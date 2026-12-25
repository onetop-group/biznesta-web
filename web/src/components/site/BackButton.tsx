'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/**
 * 뒤로 가기 버튼 — 첫 화면을 뺀 모든 화면의 왼쪽 아래에 떠 있습니다.
 *
 * ▸ 사이트 안에서 넘어왔으면 바로 앞 화면으로 돌아갑니다(브라우저 뒤로 가기와 같음).
 * ▸ 카카오톡 · 검색 링크로 바로 들어와 앞 화면이 없으면 그 메뉴의 목록이나 첫 화면으로 갑니다.
 *   홈 화면에 추가한 앱(아이폰)처럼 브라우저 뒤로 버튼이 없는 곳에서도 갇히지 않게 하기 위한 버튼입니다.
 * ▸ 아래쪽에 고정된 메뉴 · 구매 바가 있으면 그 위로 올라갑니다.
 */
const SECTIONS: string[] = ['/journal', '/design', '/category', '/book'];
const HIDDEN = /^\/(admin|review)(\/|$)/;

/** 이 문서가 열린 뒤 화면을 옮긴 횟수 */
let moves = 0;

function hasPrevious(): boolean {
  const nav = (window as unknown as { navigation?: { canGoBack?: boolean } }).navigation;
  if (typeof nav?.canGoBack === 'boolean') return nav.canGoBack;
  return moves > 0 || (window.history.length > 1 && document.referrer.startsWith(window.location.origin + '/'));
}

function parentOf(pathname: string): string {
  const top = `/${pathname.split('/')[1] ?? ''}`;
  return pathname !== top && SECTIONS.includes(top) ? top : '/';
}

export default function BackButton() {
  const pathname = usePathname();
  const router = useRouter();
  const ref = useRef<HTMLButtonElement>(null);
  const seen = useRef(pathname);
  const [bottom, setBottom] = useState(16);
  const show = pathname !== '/' && !HIDDEN.test(pathname);

  useEffect(() => {
    if (seen.current !== pathname) {
      seen.current = pathname;
      moves += 1;
    }
  }, [pathname]);

  useEffect(() => {
    if (!show) return;
    const fixedTopAt = (y: number) => {
      let top = window.innerHeight;
      for (const el of document.elementsFromPoint(40, y)) {
        for (let n: Element | null = el; n && n !== document.body && n !== ref.current; n = n.parentElement) {
          const box = n.getBoundingClientRect();
          if (getComputedStyle(n).position === 'fixed' && box.height < window.innerHeight / 2) top = Math.min(top, box.top);
        }
      }
      return top;
    };
    /* 하단 메뉴 위에 신청 바가 한 층 더 있는 화면이 있어 비어 있는 자리까지 올라갑니다 */
    const place = () => {
      let top = window.innerHeight;
      for (let i = 0; i < 3; i += 1) {
        const next = fixedTopAt(top - 6);
        if (next >= top) break;
        top = next;
      }
      setBottom(top === window.innerHeight ? 16 : Math.round(window.innerHeight - top) + 12);
    };
    let scrollTimer = 0;
    const onScroll = () => {
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(place, 150);
    };
    const timers = [0, 400, 1200].map((ms) => window.setTimeout(place, ms));
    window.addEventListener('resize', place);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.clearTimeout(scrollTimer);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', onScroll);
    };
  }, [show, pathname]);

  if (!show) return null;

  const goBack = () => {
    if (!hasPrevious()) return router.push(parentOf(pathname));
    const from = window.location.href;
    window.history.back();
    /* 돌아갈 화면이 실제로 없었던 경우 */
    window.setTimeout(() => {
      if (window.location.href === from && document.visibilityState === 'visible') router.push(parentOf(pathname));
    }, 700);
  };

  return (
    <button
      ref={ref}
      type="button"
      onClick={goBack}
      aria-label="뒤로 가기"
      className="site-back"
      style={{
        position: 'fixed',
        left: 'max(16px, env(safe-area-inset-left))',
        bottom: `max(${bottom}px, env(safe-area-inset-bottom))`,
        zIndex: 39,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        height: 44,
        padding: '0 16px 0 12px',
        border: '1px solid rgba(20, 16, 32, 0.14)',
        borderRadius: 999,
        background: 'rgba(255, 255, 255, 0.94)',
        color: '#1b1626',
        boxShadow: '0 6px 20px rgba(20, 16, 32, 0.16)',
        font: "600 14px/1 Pretendard, 'Pretendard Variable', sans-serif",
        cursor: 'pointer',
      }}
    >
      <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 5l-7 7 7 7" />
      </svg>
      뒤로
    </button>
  );
}
