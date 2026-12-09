import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from '@/components/shared/Arrows';
import JournalChrome from '@/components/journal/JournalChrome';
import { JOURNAL_CATEGORIES } from '@/data/journal';
import { listPublishedPosts } from '@/lib/journal/posts';
import { JOURNAL_CATEGORY_LABEL, fmtJournalDate, isJournalCategory, shortTitle } from '@/lib/journal/types';
import styles from '@/components/journal/JournalAll.module.css';

/**
 * 저널 전체 목록 — /journal/all  (분류 고르기: ?category=news|insight|new-design|notice)
 *
 * /journal 첫 화면(FINAL LOCK)의 「VIEW ALL JOURNAL」 · 분류 단추가 여기로 온다.
 * 공개된 글만 보인다. 아직 공개 글이 없으면 그렇다고만 알린다(가짜 글을 만들지 않는다).
 */

type SP = Promise<Record<string, string | string[] | undefined>>;

export const revalidate = 300;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const sp = await searchParams;
  const cat = typeof sp.category === 'string' && isJournalCategory(sp.category) ? sp.category : null;
  return {
    title: cat ? `JOURNAL · ${JOURNAL_CATEGORY_LABEL[cat]}` : 'JOURNAL 전체 글',
    description: '비즈네스타 저널의 소식 · 인사이트 · 새 디자인 · 공지를 모두 모아 봅니다.',
    /* 분류별 화면은 같은 목록의 부분이라 정식 주소는 하나로 둔다 */
    alternates: { canonical: '/journal/all' },
  };
}

export default async function Page({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const cat = typeof sp.category === 'string' && isJournalCategory(sp.category) ? sp.category : null;
  const posts = await listPublishedPosts({ category: cat ?? undefined, limit: 100 });

  return (
    <JournalChrome>
      <div className={styles.wrap}>
        <p className={styles.eyebrow}>BIZNESTA JOURNAL</p>
        <h1 className={styles.title}>{cat ? JOURNAL_CATEGORY_LABEL[cat] : '전체 글'}</h1>
        <p className={styles.lead}>BIZNESTA의 새로운 소식과 디자인, 비즈니스를 위한 인사이트를 전합니다.</p>

        <nav className={styles.cats} aria-label="저널 분류">
          {JOURNAL_CATEGORIES.map((k) => {
            const on = (k.id === 'all' && !cat) || k.id === cat;
            return (
              <Link key={k.id} href={k.id === 'all' ? '/journal/all' : `/journal/all?category=${k.id}`}
                    className={`${styles.cat} ${on ? styles.catOn : ''}`} aria-current={on ? 'page' : undefined}>
                {k.label}
              </Link>
            );
          })}
        </nav>

        {posts.length === 0 ? (
          <p className={styles.empty}>
            {cat ? '이 분류에는 아직 공개된 글이 없습니다.' : '곧 첫 글이 올라옵니다.'}
            {' '}<Link href="/journal" className={styles.back}>저널 첫 화면으로</Link>
          </p>
        ) : (
          <ul className={styles.list}>
            {posts.map((p, i) => (
              <li key={p.slug}>
                <Link href={`/journal/${p.slug}`} className={styles.card}>
                  <span className={styles.shot}>
                    {p.cover && <img src={p.cover.src} alt={p.cover.alt} loading={i < 3 ? undefined : 'lazy'} />}
                  </span>
                  <span className={styles.text}>
                    <span className={styles.cardCat}>{JOURNAL_CATEGORY_LABEL[p.category]}</span>
                    <span className={styles.cardTitle}>{shortTitle(p.title)}</span>
                    {(p.excerpt ?? p.metaDescription) && (
                      <span className={styles.cardExcerpt}>{p.excerpt ?? p.metaDescription}</span>
                    )}
                    <span className={styles.cardFoot}>
                      <span>{fmtJournalDate(p.publishedAt)}</span>
                      <span className={styles.more}>READ MORE <ArrowRight /></span>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </JournalChrome>
  );
}
