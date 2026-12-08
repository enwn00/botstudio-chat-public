// 채팅창에서 쓰는 작은 그림들. 모두 24×24, 선 굵기 1.8.
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const svg = (size: number, children: React.ReactNode) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P}>{children}</svg>;

const PATHS: Record<string, React.ReactNode> = {
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.5h.01" /></>,
  receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" /><path d="M9 8h6M9 12h6" /></>,
  price: <><path d="M4 4h7l9 9-7 7-9-9V4z" /><path d="M8.5 8.5h.01" /></>,
  headset: <><path d="M5 13v-1a7 7 0 0 1 14 0v1" /><rect x="3" y="13" width="4" height="6" rx="1.5" /><rect x="17" y="13" width="4" height="6" rx="1.5" /><path d="M19 19c0 1.500-2 2-5 2" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5.500l3.500 2" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.400-1 .900-1 1.700M12 17h.01" /></>,
  home: <><path d="M4 11 12 4l8 7" /><path d="M6 10v9h12v-9" /></>,
  send: <path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7z" />,
  menu: <><path d="M4 7h7M4 12h5M4 17h7" /><circle cx="16" cy="13" r="4" /><path d="m19 16 2.500 2.500" /></>,
  chevron: <path d="m6 9 6 6 6-6" />,
  back: <path d="m15 5-7 7 7 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.500 4.500 4.500L19 7" />,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.500h.01" /></>,
  refresh: <><path d="M20 11a8 8 0 1 0-2.300 6.300" /><path d="M20 5v6h-6" /></>,
};

export function Icon({ name, size = 18 }: { name: string; size?: number }) { return svg(size, PATHS[name] ?? PATHS.help); }

/** 봇 얼굴(구슬) — 강조색 그러데이션에 눈 둘. 색은 chatskin.css 의 .orb 가 --acc 로 그린다.
 *  mood: wait 답 기다림(눈이 살핌) · ok 문서 근거로 답함(오른쪽 위 ✓) · miss 답하지 못함(눈 내리깔고 갸웃 + ?) */
export function BotFace({ size = 28, big = false, mood }: { size?: number; big?: boolean; mood?: FaceMood }) {
  return (
    <span className={'orb' + (big ? ' big' : '') + (mood ? ' m-' + mood : '')} style={{ '--s': size + 'px' } as React.CSSProperties} aria-hidden="true">
      {mood === 'ok' && <span className="ck" />}
      {mood === 'miss' && <span className="q">?</span>}
    </span>
  );
}
export type FaceMood = 'wait' | 'ok' | 'miss';
