import 'server-only';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { isJournalCategory, isJournalSlug, type JournalPost } from './types';

/**
 * 로컬 미리보기 전용 — 원고(.md) 폴더를 글처럼 읽는다.
 *
 *   JOURNAL_PREVIEW_DIR=<원고 폴더>  를 .env.local 에 넣고 `next dev` 로 띄울 때만 켜진다.
 *   ★ Vercel(Preview · Production)에서는 값이 있어도 절대 켜지지 않는다.
 *   ★ 운영 DB 에 아무것도 넣지 않는다. 원고 내용은 저장소에도 복사하지 않는다.
 *
 * 원고 앞부분의 YAML(slug · category · title · seo_title · meta_description · cover_alt)을 읽는다.
 * 표지 그림은 원고에 없으므로 미리보기에서는 승인된 BIZNESTA 사진을 잠시 빌려 쓴다
 * (cover_src 가 있으면 그것을 쓴다).
 */

const FALLBACK_COVERS = ['/assets/pc14/hero.jpg', '/assets/pc12/hero.jpg', '/assets/pc07/hero.jpg', '/assets/pc16/hero.jpg'];

export function previewEnabled() {
  return Boolean(process.env.JOURNAL_PREVIEW_DIR) && !process.env.VERCEL && process.env.NODE_ENV === 'development';
}

export function frontMatter(src: string): { meta: Record<string, string>; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(src);
  if (!m) return { meta: {}, body: src };
  const meta: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, '');
  }
  return { meta, body: src.slice(m[0].length) };
}

let cache: { at: number; posts: JournalPost[] } | null = null;

export async function previewPosts(): Promise<JournalPost[]> {
  if (!previewEnabled()) return [];
  if (cache && Date.now() - cache.at < 3000) return cache.posts;

  const dir = process.env.JOURNAL_PREVIEW_DIR as string;
  let files: string[] = [];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith('.md') && !/^plan\.md$/i.test(f)).sort();
  } catch {
    return [];
  }

  const posts: JournalPost[] = [];
  /* 날짜는 미리보기용 — 파일 순서대로 하루씩 앞선 날짜를 준다(최신이 맨 앞). */
  const base = Date.parse('2026-12-10T09:00:00+09:00');
  for (const [i, f] of files.entries()) {
    const { meta, body } = frontMatter(await readFile(path.join(dir, f), 'utf8'));
    if (!meta.slug || !isJournalSlug(meta.slug) || !meta.title) continue;
    const at = new Date(base - (files.length - 1 - i) * 86400000).toISOString();
    posts.push({
      slug: meta.slug,
      category: isJournalCategory(meta.category ?? '') ? (meta.category as JournalPost['category']) : 'insight',
      title: meta.title,
      excerpt: meta.excerpt || null,
      body,
      cover: {
        src: meta.cover_src || FALLBACK_COVERS[i % FALLBACK_COVERS.length],
        alt: meta.cover_alt || meta.title,
        width: 1536, height: 470,
      },
      seoTitle: meta.seo_title || null,
      metaDescription: meta.meta_description || null,
      publishedAt: at,
      updatedAt: at,
    });
  }
  posts.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
  cache = { at: Date.now(), posts };
  return posts;
}
