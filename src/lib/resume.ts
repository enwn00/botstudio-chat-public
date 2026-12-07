// 새로 고친 뒤 대화 이어 받기 — 봇마다 {대화 id, 이어 받기 토큰} 을 이 탭의 sessionStorage 에 둔다.
// 저장소를 못 쓰면(사생활 모드 등) 이어 받지 않고 새 대화를 연다.
const KEY = (botId: string) => `botstudio-chat-resume:${botId}`;

export interface Resume { sessionId: string; resumeToken: string }

/** 저장해 둔 이어 받기 정보 — 모양이 틀리면 없는 것으로 본다 */
export function loadResume(botId: string, store: Pick<Storage, 'getItem'> | undefined = globalThis.sessionStorage): Resume | null {
  try {
    const v = JSON.parse(store?.getItem(KEY(botId)) ?? 'null') as Partial<Resume> | null;
    return v && typeof v.sessionId === 'string' && typeof v.resumeToken === 'string' && v.sessionId && v.resumeToken ? { sessionId: v.sessionId, resumeToken: v.resumeToken } : null;
  } catch { return null; }
}
export function saveResume(botId: string, r: Resume | null, store: Pick<Storage, 'setItem' | 'removeItem'> | undefined = globalThis.sessionStorage) {
  try {
    if (r) store?.setItem(KEY(botId), JSON.stringify(r));
    else store?.removeItem(KEY(botId));
  } catch { /* 저장을 못 하면 새로 고칠 때 새 대화를 연다 */ }
}
