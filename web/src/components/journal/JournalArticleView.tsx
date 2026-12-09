import Link from 'next/link';
import { ArrowRight } from '@/components/shared/Arrows';
import { MdBlocks, inline, parseMarkdown, plain, splitSummary } from '@/lib/journal/markdown';
import {
  JOURNAL_CATEGORY_LABEL, fmtJournalDate, readingMinutes, type JournalPost,
} from '@/lib/journal/types';
import styles from './JournalArticle.module.css';

/**
 * 글 한 편의 본문 화면. 공개 상세(/journal/<slug>)와 관리자 미리보기가 같은 것을 쓴다.
 *
 *   왼쪽: 분류 · 제목 · 날짜/작성자/읽는 시간 · 표지 · 요약 상자 · 본문(Markdown)
 *   오른쪽(PC): 무료 상담 상자 · 목차 — 스크롤해도 따라온다
 *   모바일: 한 줄로 쌓이고 상담 상자는 본문 끝에 온다
 */
export default function JournalArticleView({ post, author }: { post: JournalPost; author: string }) {
  const { summary, rest } = splitSummary(parseMarkdown(post.body));
  const toc = rest.filter((b) => b.t === 'h' && b.level === 2) as Extract<typeof rest[number], { t: 'h' }>[];
  const consult = `/contact?source=${encodeURIComponent(`journal-${post.slug}`)}`;
  const date = fmtJournalDate(post.publishedAt);

  const consultBox = (
    <div className={styles.consult}>
      <p className={styles.consultEyebrow}>FREE CONSULTING</p>
      <p className={styles.consultTitle}>우리 사업엔 어떤 홈페이지가<br />맞을까요?</p>
      <p className={styles.consultText}>사업과 예산을 알려 주시면 플랫폼 · 비용 · 순서를 무료로 정리해 드려요.</p>
      <Link href={consult} className={styles.consultCta}>무료 상담 신청 <ArrowRight /></Link>
    </div>
  );

  return (
    <div className={styles.wrap}>
      <article className={styles.article}>
        <p className={styles.eyebrow}>JOURNAL · {JOURNAL_CATEGORY_LABEL[post.category]}</p>
        <h1 className={styles.title}>{post.title}</h1>
        <p className={styles.meta}>
          {date && <time dateTime={post.publishedAt ?? undefined}>{date}</time>}
          <span>{author}</span>
          <span>읽는 시간 {readingMinutes(post.body)}분</span>
        </p>

        {post.cover && (
          <figure className={styles.cover}>
            <img src={post.cover.src} alt={post.cover.alt}
                 width={post.cover.width} height={post.cover.height} fetchPriority="high" />
          </figure>
        )}

        {summary && (
          <section className={styles.summary} aria-label="요약">
            <p className={styles.summaryHead}>요약</p>
            <ul>{summary.map((s, i) => <li key={i}>{inline(s, `sum${i}`)}</li>)}</ul>
          </section>
        )}

        <div className={styles.body}>
          <MdBlocks blocks={rest} cls={{
            h2: styles.h2, h3: styles.h3, p: styles.p, ul: styles.ul, ol: styles.ol,
            quote: styles.quote, tableWrap: styles.tableWrap, table: styles.table, cta: styles.inlineCta,
          }} />
        </div>

        <div className={styles.consultMobile}>{consultBox}</div>
      </article>

      <aside className={styles.side}>
        <div className={styles.sticky}>
          {consultBox}
          {toc.length > 0 && (
            <nav className={styles.toc} aria-label="목차">
              <p className={styles.tocHead}>CONTENTS</p>
              <ol>
                {toc.map((h) => <li key={h.id}><a href={`#${h.id}`}>{plain(h.text)}</a></li>)}
              </ol>
            </nav>
          )}
        </div>
      </aside>
    </div>
  );
}
