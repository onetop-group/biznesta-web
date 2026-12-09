/**
 * BIZNESTA JOURNAL — 글 한 편의 모양. 공개 화면 · 관리자 화면 · 로컬 미리보기가 같이 쓴다.
 * (server-only 아님 — 타입과 순수 함수만 둔다)
 */

export const JOURNAL_POST_CATEGORIES = ['news', 'insight', 'new-design', 'notice'] as const;
export type JournalPostCategory = (typeof JOURNAL_POST_CATEGORIES)[number];

export const JOURNAL_POST_STATUSES = ['draft', 'review', 'scheduled', 'published', 'archived'] as const;
export type JournalPostStatus = (typeof JOURNAL_POST_STATUSES)[number];

export const isJournalCategory = (v: string): v is JournalPostCategory =>
  (JOURNAL_POST_CATEGORIES as readonly string[]).includes(v);
export const isJournalStatus = (v: string): v is JournalPostStatus =>
  (JOURNAL_POST_STATUSES as readonly string[]).includes(v);

export const JOURNAL_CATEGORY_LABEL: Record<JournalPostCategory, string> = {
  news: 'NEWS',
  insight: 'INSIGHT',
  'new-design': 'NEW DESIGN',
  notice: 'NOTICE',
};

/** 주소에 쓰는 글 이름. 'all' 은 /journal/all 전체 목록 주소라 쓸 수 없다. DB 제약과 같다. */
export const JOURNAL_SLUG_RE = /^[a-z0-9][a-z0-9-]{1,98}[a-z0-9]$/;
export const isJournalSlug = (v: string) => JOURNAL_SLUG_RE.test(v) && v !== 'all';

export type JournalPostCover = { src: string; alt: string; width?: number; height?: number };

/** 공개 화면이 쓰는 글 */
export type JournalPost = {
  slug: string;
  category: JournalPostCategory;
  title: string;
  excerpt: string | null;
  body: string;
  cover: JournalPostCover | null;
  seoTitle: string | null;
  metaDescription: string | null;
  publishedAt: string | null;
  updatedAt: string | null;
};

/** 표지로 쓸 수 있는 주소인가 — 사이트 안 경로(/…) 또는 https 만. */
export const isSafeCoverSrc = (src: string) => /^\/(?!\/)[^\s]*$/.test(src) || /^https:\/\/[^\s]+$/.test(src);

export function coverOf(raw: unknown): JournalPostCover | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  const src = typeof c.src === 'string' ? c.src.trim() : '';
  if (!src || !isSafeCoverSrc(src)) return null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined);
  return {
    src,
    alt: typeof c.alt === 'string' ? c.alt : '',
    width: num(c.width),
    height: num(c.height),
  };
}

/** 한국어 기준 대략 분당 500자 */
export function readingMinutes(body: string) {
  const chars = body.replace(/[#>*|`\-\[\]()]/g, '').replace(/\s+/g, '').length;
  return Math.max(1, Math.round(chars / 500));
}

/** 2026.12.09 (한국 시간) */
export function fmtJournalDate(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Seoul',
  }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${get('year')}.${get('month')}.${get('day')}`;
}

/** 목록 카드용 짧은 제목 — 「—」 앞부분. 없으면 전체. */
export const shortTitle = (title: string) => title.split(/\s+—\s+/)[0].trim() || title;
