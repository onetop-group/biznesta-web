import type { MetadataRoute } from 'next';
import { PUBLIC_ROUTES, SITE_URL } from '@/lib/site';
import { listPublishedPosts } from '@/lib/journal/posts';

/**
 * 실제로 존재하는 공개 route 만 넣는다.
 *
 * - `/review/*` (Visual Master 검수용 내부 경로) 는 넣지 않는다.
 * - `/category/[slug]` · `/design/[slug]` 는 카테고리·디자인별 실제 콘텐츠
 *   데이터가 아직 없다. 가짜 slug 를 만들지 않으므로 지금은 넣지 않고,
 *   Design Library 단계에서 실제 목록으로 채운다.
 * - 2026-12-09 — 공개된 저널 글(/journal/<slug>)을 DB 에서 읽어 넣는다.
 *   초안 · 예약 · 보관 글은 DB(RLS)가 걸러 준다. DB 가 없으면 아무것도 더하지 않는다.
 */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const priority: Record<string, number> = {
    '/': 1, '/contact': 0.9, '/design': 0.8, '/price': 0.8,
    '/service': 0.7, '/solution': 0.7, '/portfolio': 0.7,
    '/privacy': 0.2, '/brand': 0.3,
  };
  const pages: MetadataRoute.Sitemap = PUBLIC_ROUTES.map((path) => ({
    url: `${SITE_URL}${path === '/' ? '' : path}`,
    lastModified: now,
    changeFrequency: path === '/' ? 'weekly' : 'monthly',
    priority: priority[path] ?? 0.6,
  }));

  const posts = await listPublishedPosts({ limit: 100 });
  if (posts.length > 0) {
    pages.push({ url: `${SITE_URL}/journal/all`, lastModified: now, changeFrequency: 'weekly', priority: 0.5 });
    for (const p of posts) {
      pages.push({
        url: `${SITE_URL}/journal/${p.slug}`,
        lastModified: p.updatedAt ? new Date(p.updatedAt) : now,
        changeFrequency: 'monthly',
        priority: 0.6,
      });
    }
  }
  return pages;
}
