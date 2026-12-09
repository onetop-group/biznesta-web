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
 *
 * 2026-12-09 속도 — 0008 적용 전에는 DB 조회가 응답 없이 오래 걸려 글 상세가 15초 가까이 걸렸다.
 * 그래서 DB 글 읽기는 JOURNAL_DB_READ=on 일 때만 하고(0008 적용 뒤 켠다), 켜져 있어도
 * 1.5초 안에 답이 없거나 표가 없으면 바로 원고 글만 쓴다(표가 없으면 5분 동안 다시 묻지 않는다).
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

const DB_TIMEOUT_MS = 1500;
let dbOffUntil = 0;

/** DB 글 읽기를 해도 되는가 — 스위치가 켜져 있고, 최근에 표 없음/시간초과가 없었을 때만 */
function journalDb() {
  if (process.env.JOURNAL_DB_READ !== 'on') return null;
  if (Date.now() < dbOffUntil) return null;
  return getSupabase();
}

/** DB 조회를 짧게 끊는다. 실패하면 null(원고 글로 넘어간다). */
async function dbRead<T>(run: (signal: AbortSignal) => PromiseLike<{ data: T | null; error: { code?: string } | null }>): Promise<T | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), DB_TIMEOUT_MS);
  try {
    const { data, error } = await run(ctl.signal);
    if (error) {
      /* 표가 없다(0008 미적용) · 시간초과 → 5분 동안 DB 를 건너뛴다 */
      dbOffUntil = Date.now() + 5 * 60_000;
      return null;
    }
    return data;
  } catch {
    dbOffUntil = Date.now() + 5 * 60_000;
    return null;
  } finally {
    clearTimeout(timer);
  }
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

  const db = journalDb();
  if (!db) return cap(files);
  const data = await dbRead((signal) => {
    let q = db.from('journal_posts').select(LIST_COLUMNS)
      .eq('status', 'published')
      .lte('published_at', new Date().toISOString())
      .order('published_at', { ascending: false })
      .limit(Math.min(opts.limit ?? 100, 100));
    if (opts.category) q = q.eq('category', opts.category);
    return q.abortSignal(signal);
  });
  const fromDb = !data ? [] : (data as unknown as Row[]).map(toPost);
  return cap(mergePosts(fromDb, files));
}

export async function getPublishedPost(slug: string): Promise<JournalPost | null> {
  if (!isJournalSlug(slug)) return null;

  if (previewEnabled()) {
    return (await previewPosts()).find((p) => p.slug === slug) ?? null;
  }

  const file = (await staticPublishedPosts()).find((p) => p.slug === slug) ?? null;
  const db = journalDb();
  if (!db) return file;
  const data = await dbRead((signal) => db.from('journal_posts').select(COLUMNS)
    .eq('slug', slug)
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString())
    .abortSignal(signal)
    .maybeSingle());
  if (!data) return file;
  return toPost(data as unknown as Row);
}

/** 지금 공개된 원고 글 주소 — 글 상세를 미리 만들어 둘 때 쓴다 */
export async function staticPostSlugs(): Promise<string[]> {
  return (await staticPublishedPosts()).map((p) => p.slug);
}

/** 관련 글 — 같은 분류 먼저, 모자라면 최신 글로 채운다. */
export async function relatedPosts(post: JournalPost, n = 3): Promise<JournalPost[]> {
  const all = (await listPublishedPosts({ limit: 30 })).filter((p) => p.slug !== post.slug);
  const same = all.filter((p) => p.category === post.category);
  const rest = all.filter((p) => p.category !== post.category);
  return [...same, ...rest].slice(0, n);
}
