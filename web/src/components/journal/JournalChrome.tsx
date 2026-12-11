import Link from 'next/link';
import { ArrowRight } from '@/components/shared/Arrows';
import MobileMenu from '@/components/site/MobileMenu';
import BusinessInfo from '@/components/site/BusinessInfo';
import { BOOK_NAV, consultHref, withJournal } from '@/data/navigation';
import { pc12 } from '@/data/pc12';
import { mo12 } from '@/data/mo12';
import { JOURNAL_COPY } from '@/data/journal';
import styles from './JournalChrome.module.css';

/**
 * 저널 글 상세 · 전체 목록이 쓰는 머리줄과 아래 네이비 상담 띠.
 *
 * 32화면(FINAL LOCK)과 달리 이 화면들은 글 길이만큼 아래로 길어지는 읽기 화면이라
 * 좌표 무대(--s)를 쓰지 않는다. 대신 공식 머리줄의 재료(로고 · 7개 메뉴 + BOOK ·
 * 제작 상담하기)와 저널 목록의 네이비 띠 문구를 그대로 가져와 같은 얼굴을 만든다.
 */
export default function JournalChrome({ children, source }: { children: React.ReactNode; source?: string }) {
  const { header } = pc12;
  const nav = withJournal([...header.nav, BOOK_NAV]);
  const band = JOURNAL_COPY.band;
  const consult = source ? `/contact?source=${encodeURIComponent(source)}` : consultHref('journal');

  return (
    <>
      <header className={styles.header}>
        <div className={styles.headInner}>
          <Link href="/" className={styles.brand} aria-label="BIZNESTA 홈으로">
            <img className={styles.wordmark} src={header.wordmark.src} alt={header.wordmark.alt}
                 width={190} height={35} />
            <img className={styles.lockup} src={mo12.header.logo.src} alt={mo12.header.logo.alt}
                 width={112} height={28} />
            <span className={styles.tagline}>{header.tagline}</span>
          </Link>
          <nav className={styles.nav} aria-label="주 메뉴">
            {nav.map((n) => (
              <Link key={n.en} href={n.href} className={styles.navItem}>
                <span className={styles.navEn}>{n.en}</span>
                <span className={styles.navKo}>{n.ko}</span>
              </Link>
            ))}
          </nav>
          <Link href={consult} className={styles.headCta}>
            {band.cta}
            <ArrowRight />
          </Link>
          <MobileMenu cls={{ btn: styles.menuBtn, burger: styles.burger, label: styles.menuLabel }}
                      label={mo12.header.menuLabel} />
        </div>
      </header>

      <main className={styles.main}>{children}</main>

      <section className={styles.band} aria-label="제작 상담">
        <div className={styles.bandInner}>
          <div className={styles.bandBrand}>
            <img src="/assets/pc05/logo-wordmark-white.png" alt="BIZNESTA" width={152} height={28} />
            <span>{header.tagline}</span>
          </div>
          <div className={styles.bandCopy}>
            <p className={styles.bandLabel}>{band.label}</p>
            <p className={styles.bandTitle}>{band.title.map((l) => <span key={l}>{l}</span>)}</p>
          </div>
          <p className={styles.bandNote}>{band.note.map((l) => <span key={l}>{l}</span>)}</p>
          <Link href={consult} className={styles.bandCta}>
            {band.cta}
            <ArrowRight />
          </Link>
          <ul className={styles.bandKeys} aria-hidden>
            {band.keywords.map((k) => <li key={k}>{k}</li>)}
          </ul>
        </div>
      </section>
      <BusinessInfo />
    </>
  );
}
