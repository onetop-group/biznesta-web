import 'server-only';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { frontMatter } from './preview';
import { coverOf, isJournalCategory, isJournalSlug, type JournalPost } from './types';

/**
 * 저장소 안 정적 원고 — content/journal/*.md
 *
 * 2026-12-09 — 첫 글 3편은 운영 DB(0008) 적용 전이라 원고 파일로 공개한다.
 * 공개 화면은 DB 글과 이 원고를 합쳐 보여 준다(posts.ts). 같은 slug 가 DB 에도 있으면
 * DB 글이 이긴다 → 나중에 DB 로 옮긴 뒤 이 파일을 지우면 그대로 이어진다.
 *
 * 원고 앞부분(YAML) 필수: slug · category · title · published_at(ISO)
 * 선택: excerpt · seo_title · meta_description · cover_src · cover_alt · updated_at
 * published_at 이 미래면 그 시각까지 보이지 않는다(예약). status: draft 면 보이지 않는다.
 *
 * ★ Vercel 서버 함수에 이 폴더가 실리도록 next.config.ts 의 outputFileTracingIncludes 에 넣어 두었다.
 */

const DIR = path.join(process.cwd(), 'content', 'journal');

let cache: JournalPost[] | null = null;

async function loadAll(): Promise<JournalPost[]> {
  if (cache && process.env.NODE_ENV === 'production') return cache;
  let files: string[] = [];
  try {
    files = (await readdir(DIR)).filter((f) => f.endsWith('.md')).sort();
  } catch {
    return [];
  }
  const posts: JournalPost[] = [];
  for (const f of files) {
    const { meta, body } = frontMatter(await readFile(path.join(DIR, f), 'utf8'));
    if (!meta.slug || !isJournalSlug(meta.slug) || !meta.title) continue;
    if ((meta.status ?? 'published') !== 'published') continue;
    const at = meta.published_at ? new Date(meta.published_at) : null;
    if (!at || Number.isNaN(at.getTime())) continue;
    const up = meta.updated_at ? new Date(meta.updated_at) : at;
    posts.push({
      slug: meta.slug,
      category: isJournalCategory(meta.category ?? '') ? (meta.category as JournalPost['category']) : 'insight',
      title: meta.title,
      excerpt: meta.excerpt || null,
      body,
      cover: coverOf(meta.cover_src ? { src: meta.cover_src, alt: meta.cover_alt ?? '', width: 1600, height: 900 } : null),
      seoTitle: meta.seo_title || null,
      metaDescription: meta.meta_description || null,
      publishedAt: at.toISOString(),
      updatedAt: (Number.isNaN(up.getTime()) ? at : up).toISOString(),
    });
  }
  cache = posts;
  return posts;
}

/** 지금 공개된 정적 글(최신순) */
export async function staticPublishedPosts(): Promise<JournalPost[]> {
  const now = Date.now();
  return (await loadAll())
    .filter((p) => Date.parse(p.publishedAt ?? '') <= now)
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
}
