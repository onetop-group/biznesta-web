import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * 저널 본문용 작은 Markdown 읽개.
 *
 * HTML 을 문자열로 만들어 꽂지 않는다(dangerouslySetInnerHTML 없음) — 글자는 전부
 * React 가 이스케이프한다. 그래서 본문에 <script> 가 적혀 있어도 글자로만 보인다.
 * 원고가 실제로 쓰는 문법만 지원한다:
 *   ## / ### 제목 · 문단(줄바꿈 유지) · - 목록 · 1. 목록 · > 인용 · | 표 |
 *   **굵게** · [링크](/경로 또는 https://…) · `코드`
 */

export type MdInline = string;
export type MdBlock =
  | { t: 'h'; level: 2 | 3; text: MdInline; id: string }
  | { t: 'p'; lines: MdInline[] }
  | { t: 'ul'; items: MdInline[] }
  | { t: 'ol'; items: MdInline[]; start: number }
  | { t: 'quote'; lines: MdInline[] }
  | { t: 'table'; head: MdInline[]; rows: MdInline[][] };

const isTableLine = (l: string) => /^\s*\|.*\|\s*$/.test(l);
const isSepLine = (l: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
const cells = (l: string) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
const ulRe = /^\s*[-*]\s+(.*)$/;
const olRe = /^\s*(\d+)[.)]\s+(.*)$/;

export function parseMarkdown(src: string): MdBlock[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const out: MdBlock[] = [];
  let hi = 0;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    const h = /^(#{2,3})\s+(.*)$/.exec(line);
    if (h) {
      out.push({ t: 'h', level: h[1].length as 2 | 3, text: h[2].trim(), id: `s${++hi}` });
      i++; continue;
    }
    /* # 한 개짜리 제목은 글 제목과 겹치므로 2단계로 내린다 */
    const h1 = /^#\s+(.*)$/.exec(line);
    if (h1) { out.push({ t: 'h', level: 2, text: h1[1].trim(), id: `s${++hi}` }); i++; continue; }

    if (isTableLine(line) && i + 1 < lines.length && isSepLine(lines[i + 1])) {
      const head = cells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && isTableLine(lines[i])) { rows.push(cells(lines[i])); i++; }
      out.push({ t: 'table', head, rows });
      continue;
    }

    if (/^\s*>/.test(line)) {
      const q: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) { q.push(lines[i].replace(/^\s*>\s?/, '')); i++; }
      out.push({ t: 'quote', lines: q.filter((x) => x.trim()) });
      continue;
    }

    if (ulRe.test(line)) {
      const items: string[] = [];
      while (i < lines.length && ulRe.test(lines[i])) { items.push(ulRe.exec(lines[i])![1]); i++; }
      out.push({ t: 'ul', items });
      continue;
    }

    if (olRe.test(line)) {
      const start = Number(olRe.exec(line)![1]) || 1;
      const items: string[] = [];
      while (i < lines.length && olRe.test(lines[i])) { items.push(olRe.exec(lines[i])![2]); i++; }
      out.push({ t: 'ol', items, start });
      continue;
    }

    const p: string[] = [];
    while (
      i < lines.length && lines[i].trim() &&
      !/^#{1,3}\s/.test(lines[i]) && !/^\s*>/.test(lines[i]) &&
      !ulRe.test(lines[i]) && !olRe.test(lines[i]) &&
      !(isTableLine(lines[i]) && i + 1 < lines.length && isSepLine(lines[i + 1]))
    ) { p.push(lines[i].trim()); i++; }
    out.push({ t: 'p', lines: p });
  }
  return out;
}

/** 링크로 열어도 되는 주소 — 사이트 안 경로, https, mailto, tel 만 */
const safeHref = (href: string) =>
  /^\/(?!\/)/.test(href) || /^https:\/\//.test(href) || /^(mailto|tel):/.test(href) || /^#/.test(href);

/** **굵게** · [링크](주소) · `코드` */
export function inline(text: string, key = 'i'): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*)|(\[([^\]]+)\]\(([^)\s]+)\))|(`([^`]+)`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${n++}`;
    if (m[1]) out.push(<strong key={k}>{inline(m[2], k)}</strong>);
    else if (m[3]) {
      const href = m[5];
      if (!safeHref(href)) out.push(m[4]);
      else if (href.startsWith('/')) out.push(<Link key={k} href={href}>{inline(m[4], k)}</Link>);
      else out.push(<a key={k} href={href} target="_blank" rel="noopener noreferrer">{inline(m[4], k)}</a>);
    } else if (m[6]) out.push(<code key={k}>{m[7]}</code>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** 글자만 — 목차 · 설명문에 쓴다 */
export const plain = (text: string) =>
  text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/`([^`]+)`/g, '$1');

/**
 * 원고 맨 앞의 「**요약**」 + 목록을 따로 떼어 낸다 (시안의 요약 상자).
 * 없으면 summary 가 null 이다.
 */
export function splitSummary(blocks: MdBlock[]): { summary: string[] | null; rest: MdBlock[] } {
  const [a, b] = blocks;
  if (a?.t === 'p' && a.lines.length === 1 && /^\*\*\s*요약\s*\*\*$/.test(a.lines[0]) && b?.t === 'ul') {
    return { summary: b.items, rest: blocks.slice(2) };
  }
  return { summary: null, rest: blocks };
}

export function MdBlocks({ blocks, cls }: {
  blocks: MdBlock[];
  cls: { h2: string; h3: string; p: string; ul: string; ol: string; quote: string; tableWrap: string; table: string; cta: string };
}) {
  return (
    <>
      {blocks.map((b, i) => {
        const k = `b${i}`;
        switch (b.t) {
          case 'h':
            return b.level === 2
              ? <h2 key={k} id={b.id} className={cls.h2}>{inline(b.text, k)}</h2>
              : <h3 key={k} id={b.id} className={cls.h3}>{inline(b.text, k)}</h3>;
          case 'p': {
            /* 문단 전체가 사이트 안 링크 하나면 버튼으로 보여 준다 (원고 끝의 상담 링크) */
            const only = b.lines.length === 1 && /^\[([^\]]+)\]\((\/[^)\s]*)\)$/.exec(b.lines[0]);
            if (only) return <p key={k} className={cls.p}><Link href={only[2]} className={cls.cta}>{only[1]}</Link></p>;
            return (
              <p key={k} className={cls.p}>
                {b.lines.map((l, j) => (
                  <span key={j}>{j > 0 && <br />}{inline(l, `${k}-${j}`)}</span>
                ))}
              </p>
            );
          }
          case 'ul':
            return <ul key={k} className={cls.ul}>{b.items.map((it, j) => <li key={j}>{inline(it, `${k}-${j}`)}</li>)}</ul>;
          case 'ol':
            return <ol key={k} className={cls.ol} start={b.start}>{b.items.map((it, j) => <li key={j}>{inline(it, `${k}-${j}`)}</li>)}</ol>;
          case 'quote':
            return (
              <blockquote key={k} className={cls.quote}>
                {b.lines.map((l, j) => <p key={j}>{inline(l, `${k}-${j}`)}</p>)}
              </blockquote>
            );
          case 'table':
            return (
              <div key={k} className={cls.tableWrap}>
                <table className={cls.table}>
                  <thead><tr>{b.head.map((c, j) => <th key={j} scope="col">{inline(c, `${k}-h${j}`)}</th>)}</tr></thead>
                  <tbody>
                    {b.rows.map((r, ri) => (
                      <tr key={ri}>{b.head.map((_, ci) => <td key={ci}>{inline(r[ci] ?? '', `${k}-${ri}-${ci}`)}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </>
  );
}
