import 'server-only';
import { getSupabase } from '@/lib/supabase';
import { previewEnabled, previewPosts } from './preview';
import { staticPublishedPosts } from './static';
import {
  coverOf, isJournalCategory, isJournalSlug,
  type JournalPost, type JournalPostCategory,
} from './types';

/**
 * 공개 저널 글 읽기 (읽기 전용 · anon).
 *
 * 무엇을 보여 줄지는 DB 가 정한다 — journal_posts 의 RLS 가 anon 에게
 * `status = 'published' and published_at <= now()` 인 행만 연다(0008).
 * 코드에서도 같은 조건을 한 번 더 건다(정책이 빠진 환경에서 초안이 새지 않게).
 *
 * 저장소 원고(content/journal/*.md · static.ts)도 합쳐 보여 준다(같은 slug 는 DB 우선).
 * Supabase 가 없거나 표가 아직 없으면(0008 적용 전) 원고 글만 나온다.
 * 둘 다 없으면 /journal 은 처음 승인된 하드코딩 4개 그대로, 글 상세는 404.
 */

const COLUMNS = 'slug, category, title, excerpt, body, cover, seo_title, meta_description, published_at, updated_at';
const LIST_COLUMNS = 'slug, category, title, excerpt, cover, seo_title, meta_description, published_at, updated_at';

type Row = {
  slug: string; category: string; title: string; excerpt: string | null; body?: string | null;
  cover: unknown; seo_title: string | null; meta_description: string | null;
  published_at: string | null; updated_at: string | null;
};

const toPost = (r: Row): JournalPost => ({
  slug: String(r.slug),
  category: isJournalCategory(String(r.category)) ? (r.category as JournalPostCategory) : 'insight',
  title: String(r.title),
  excerpt: r.excerpt,
  body: r.body ?? '',
  cover: coverOf(r.cover),
  seoTitle: r.seo_title,
  metaDescription: r.meta_description,
  publishedAt: r.published_at,
  updatedAt: r.updated_at,
});

/** DB 글 + 저장소 원고(content/journal). 같은 slug 면 DB 가 이긴다. 최신순. */
function mergePosts(db: JournalPost[], files: JournalPost[]): JournalPost[] {
  const seen = new Set(db.map((p) => p.slug));
  return [...db, ...files.filter((p) => !seen.has(p.slug))]
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
}

export async function listPublishedPosts(
  opts: { category?: JournalPostCategory; limit?: number } = {},
): Promise<JournalPost[]> {
  if (previewEnabled()) {
    const all = await previewPosts();
    const f = opts.category ? all.filter((p) => p.category === opts.category) : all;
    return opts.limit ? f.slice(0, opts.limit) : f;
  }

  const files = (await staticPublishedPosts())
    .filter((p) => !opts.category || p.category === opts.category);
  const cap = (xs: JournalPost[]) => xs.slice(0, Math.min(opts.limit ?? 100, 100));

  const db = getSupabase();
  if (!db) return cap(files);
  let q = db.from('journal_posts').select(LIST_COLUMNS)
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString())
    .order('published_at', { ascending: false })
    .limit(Math.min(opts.limit ?? 100, 100));
  if (opts.category) q = q.eq('category', opts.category);

  const { data, error } = await q;
  const fromDb = error || !data ? [] : (data as unknown as Row[]).map(toPost);
  return cap(mergePosts(fromDb, files));
}

export async function getPublishedPost(slug: string): Promise<JournalPost | null> {
  if (!isJournalSlug(slug)) return null;

  if (previewEnabled()) {
    return (await previewPosts()).find((p) => p.slug === slug) ?? null;
  }

  const file = (await staticPublishedPosts()).find((p) => p.slug === slug) ?? null;
  const db = getSupabase();
  if (!db) return file;
  const { data, error } = await db.from('journal_posts').select(COLUMNS)
    .eq('slug', slug)
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString())
    .maybeSingle();
  if (error || !data) return file;
  return toPost(data as unknown as Row);
}

/** 관련 글 — 같은 분류 먼저, 모자라면 최신 글로 채운다. */
export async function relatedPosts(post: JournalPost, n = 3): Promise<JournalPost[]> {
  const all = (await listPublishedPosts({ limit: 30 })).filter((p) => p.slug !== post.slug);
  const same = all.filter((p) => p.category === post.category);
  const rest = all.filter((p) => p.category !== post.category);
  return [...same, ...rest].slice(0, n);
}
