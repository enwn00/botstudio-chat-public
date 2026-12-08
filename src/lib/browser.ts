// 이 브라우저에서 이어 보기(CH-1) — 봇이 「이 브라우저에서 이어 보기」일 때만 서버가 browserToken 을 준다.
// localStorage 키 botstudio-chat-browser:{botId} 에 { sessionId, browserToken, browserUntil } 셋만 둔다(메시지 · 고객 말 · 탭 토큰 · #ct 는 두지 않음).
// 저장소를 못 쓰면(사생활 모드 등) 이 기능 없이 탭마다 새 대화로 돈다.
const KEY = (botId: string) => `botstudio-chat-browser:${botId}`;

export interface BrowserRecord { sessionId: string; browserToken: string; browserUntil: string }
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const local = (): Store | undefined => { try { return globalThis.localStorage; } catch { return undefined; } };

/** 저장해 둔 기록 — 모양이 틀리거나 browserUntil 이 지났으면 없는 것으로 본다 */
export function loadBrowser(botId: string, now = Date.now(), store: Store | undefined = local()): BrowserRecord | null {
  try {
    const v = JSON.parse(store?.getItem(KEY(botId)) ?? 'null') as Partial<BrowserRecord> | null;
    if (!v || typeof v.sessionId !== 'string' || typeof v.browserToken !== 'string' || typeof v.browserUntil !== 'string' || !v.sessionId || !v.browserToken) return null;
    const until = Date.parse(v.browserUntil);
    if (!Number.isFinite(until) || until <= now) return null;
    return { sessionId: v.sessionId, browserToken: v.browserToken, browserUntil: v.browserUntil };
  } catch { return null; }
}
/** 셋만 골라 저장한다(null 이면 지움) */
export function saveBrowser(botId: string, r: BrowserRecord | null, store: Store | undefined = local()) {
  try {
    if (r) store?.setItem(KEY(botId), JSON.stringify({ sessionId: r.sessionId, browserToken: r.browserToken, browserUntil: r.browserUntil }));
    else store?.removeItem(KEY(botId));
  } catch { /* 저장을 못 하면 새 탭에서 새 대화 */ }
}
/** 대화를 새로 열었을 때 — browserToken 이 있으면 그 대화로 바꾸고, 없으면(탭마다 새 대화 봇) 지운다 */
export function keepStarted(botId: string, started: { sessionId: string; browserToken?: string; browserUntil?: string }, store: Store | undefined = local()) {
  saveBrowser(botId, started.browserToken && started.browserUntil ? { sessionId: started.sessionId, browserToken: started.browserToken, browserUntil: started.browserUntil } : null, store);
}
/**
 * 입력 · 이어 받기 응답의 browserUntil — 기록이 이 대화의 것일 때만 손댄다(다른 탭이 [새 대화 시작]으로 바꾼 기록은 그대로).
 * 값이 있으면 시각만 바꾸고, 없으면(끝난 대화 · 봇이 탭마다 새 대화로 바뀜) 지운다. 이 대화가 아직 이어 보기 대상인지 돌려준다
 */
export function touchBrowser(botId: string, sessionId: string, until: string | undefined, store: Store | undefined = local()): boolean {
  try {
    const raw = JSON.parse(store?.getItem(KEY(botId)) ?? 'null') as Partial<BrowserRecord> | null;
    if (!raw || raw.sessionId !== sessionId || typeof raw.browserToken !== 'string') return false;
    saveBrowser(botId, until ? { sessionId, browserToken: raw.browserToken, browserUntil: until } : null, store);
    return !!until;
  } catch { return false; }
}
