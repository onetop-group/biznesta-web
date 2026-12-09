import type { Metadata } from 'next';
import Screen from '@/components/site/Screen';
import JournalPc from '@/components/journal/JournalPc';
import JournalMo from '@/components/journal/JournalMo';
import { JOURNAL_STORIES, type JournalStory } from '@/data/journal';
import { listPublishedPosts } from '@/lib/journal/posts';
import { shortTitle } from '@/lib/journal/types';

export const metadata: Metadata = {
  title: 'BIZNESTA JOURNAL',
  description: '비즈네스타의 소식과 인사이트, 새 디자인과 공지를 한곳에서 봅니다.',
  alternates: { canonical: '/journal' },
};

/* 새 글이 공개되면 5분 안에 카드에 나온다 (관리자 저장 시에는 바로 갱신) */
export const revalidate = 300;

/**
 * JOURNAL 공식 Visual Master(2026-09-08 FINAL LOCK)를 그대로 연다.
 * 화면 구성 · 타이포 · 사진은 건드리지 않는다.
 *
 * 2026-12-09 — 공개된 글이 있으면 최신 4개를 카드 자리에 넣는다. 없으면(DB 미설정 ·
 * 0008 미적용 · 공개 글 0개) stories 를 넘기지 않아 처음 승인된 4개가 그대로 나온다.
 */
export default async function Page() {
  const posts = await listPublishedPosts({ limit: 4 });
  const stories: JournalStory[] | undefined = posts.length > 0
    ? posts.map((p): JournalStory => ({
        id: p.slug,
        category: p.category,
        title: [shortTitle(p.title)],
        cover: p.cover
          ? {
              /* 저장소 표지(/assets/journal/<slug>/cover.jpg)는 같은 자리에 webp 가 있다 */
              webp: /^\/assets\/journal\/[a-z0-9-]+\/cover\.jpg$/.test(p.cover.src)
                ? p.cover.src.replace(/\.jpg$/, '.webp') : undefined,
              jpg: p.cover.src, position: '50% 50%', alt: p.cover.alt,
            }
          /* 표지가 없는 글은 저널 히어로 사진을 빌린다(승인된 BIZNESTA 사진) */
          : { webp: '/assets/pc09/hero.webp', jpg: '/assets/pc09/hero.jpg', position: '50% 50%', alt: '' },
        publishedAt: p.publishedAt ?? undefined,
        href: `/journal/${p.slug}`,
      }))
      /* 공개 글이 4개 미만이면 빈 칸 없이 처음 승인된 카드로 채운다 */
      .concat(JOURNAL_STORIES)
      .slice(0, 4)
    : undefined;

  return <Screen desktop={<JournalPc stories={stories} />} mobile={<JournalMo stories={stories} />} />;
}
