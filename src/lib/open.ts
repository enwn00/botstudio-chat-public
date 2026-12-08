// 챗봇을 열 때 어느 대화를 보일지 고른다(CHT-24 · CH-1).
// ① 이 탭의 탭 토큰(sessionStorage)이 있으면 그 대화(같은 탭 새로 고침, 지금과 같음)
// ② 없고 주소에 ?start= 가 없고, 이 브라우저 기록(localStorage)이 있고 시각이 지나지 않았으면 브라우저 토큰으로 이어 받기
// ③ 그 밖은 새 대화
import { ApiError, isReauth, resumeBrowser, resumeSession, startCodeOfUrl, startSession, type ReauthNeeded, type View } from './api';
import { keepStarted, loadBrowser, saveBrowser, touchBrowser } from './browser';
import { loadResume, saveResume } from './resume';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Started = Awaited<ReturnType<typeof startSession>>;
export interface OpenDeps {
  resumeSession: typeof resumeSession; resumeBrowser: typeof resumeBrowser; startSession: (botId: string) => Promise<Started>;
  startCode: string; now: number;
  /** 시험에서만 — 기본은 sessionStorage · localStorage */
  tab?: Store; local?: Store;
}
export type Opened =
  /** lost: 이어 받지 못해 새 대화를 열었다(안내함). resumed: 새 탭에서 이 브라우저 기록으로 이어 받았고 고객 말이 있다(안내 줄). browser: 이 대화가 브라우저 이어 보기 대상 */
  | { kind: 'view'; view: View & { sessionId: string }; lost: boolean; resumed: boolean; browser: boolean }
  /** 인증한 대화 — 다시 인증 카드 */
  | { kind: 'reauth'; sessionId: string; browserToken: string; need: ReauthNeeded['reauth'] };

/** 이어 받은 대화에 고객 말이 있는가 — 없으면(열기만 한 대화) 「이어서 보여 드려요」 안내 줄을 내지 않는다 */
export const hasCustomerTalk = (v: Pick<View, 'messages'>): boolean => v.messages.some((m) => m.type === 'user');

const is4xx = (e: unknown) => e instanceof ApiError && e.status >= 400 && e.status < 500;

/** 새 대화를 열고 두 기록을 그 대화로 바꾼다 */
export async function startFresh(botId: string, d: Pick<OpenDeps, 'startSession' | 'tab' | 'local'>) {
  const started = await d.startSession(botId);
  saveResume(botId, started.resumeToken ? { sessionId: started.sessionId, resumeToken: started.resumeToken } : null, d.tab ?? globalThis.sessionStorage);
  keepStarted(botId, started, d.local);
  return { view: started, browser: !!started.browserToken };
}

export async function openSession(botId: string, deps: Partial<OpenDeps> = {}): Promise<Opened> {
  const d: OpenDeps = { resumeSession, resumeBrowser, startSession: (b) => startSession(b), startCode: startCodeOfUrl(), now: Date.now(), ...deps };
  const tabStore = d.tab ?? globalThis.sessionStorage;
  let lost = false;
  const saved = loadResume(botId, tabStore);
  if (saved) {
    // ① 같은 탭 새로 고침 — 연결이 잠깐 끊긴 것일 수 있어 한 번 더, 4xx 면 바로 새 대화(안내)
    for (let tries = 0; tries < 2; tries++) {
      try {
        const view = await d.resumeSession(saved.sessionId, saved.resumeToken);
        const browser = loadBrowser(botId, d.now, d.local)?.sessionId === saved.sessionId;
        return { kind: 'view', view: { ...view, sessionId: saved.sessionId }, lost: false, resumed: false, browser };
      } catch (e) { if (is4xx(e)) break; }
    }
    saveResume(botId, null, tabStore);
    lost = true;
  } else if (!d.startCode) {
    const rec = loadBrowser(botId, d.now, d.local);
    if (rec) {
      // ② 새 탭 · 브라우저를 다시 켠 뒤 — 404 면 조용히 새 대화(시간이 지나 새로 시작하는 것은 고객이 기대한 일), 연결 오류는 한 번 더 해 보고 안내
      let gone = false;
      for (let tries = 0; tries < 2; tries++) {
        try {
          const r = await d.resumeBrowser(rec.sessionId, rec.browserToken);
          if (isReauth(r)) return { kind: 'reauth', sessionId: rec.sessionId, browserToken: rec.browserToken, need: r.reauth };
          if (r.resumeToken) saveResume(botId, { sessionId: rec.sessionId, resumeToken: r.resumeToken }, tabStore);
          const browser = touchBrowser(botId, rec.sessionId, r.browserUntil, d.local);
          return { kind: 'view', view: { ...r, sessionId: rec.sessionId }, lost: false, resumed: hasCustomerTalk(r), browser };
        } catch (e) { if (is4xx(e)) { gone = true; break; } }
      }
      saveBrowser(botId, null, d.local);
      lost = !gone;
    }
  }
  const fresh = await startFresh(botId, d);
  return { kind: 'view', view: fresh.view, lost, resumed: false, browser: fresh.browser };
}

/**
 * 화면이 부르는 열기 — 같은 봇을 여는 일이 겹치면 요청 하나를 함께 쓴다.
 * 개발 모드는 화면을 열 때 effect 를 두 번 돌려(StrictMode) 열기가 두 번 겹친다. 따로 보내면 대화가 둘 생기고,
 * 화면은 한쪽 대화를 쓰는데 저장소에는 늦게 온 다른 쪽 대화가 적힐 수 있다(새 탭이 엉뚱한 빈 대화를 이어 받음).
 * 끝나면(성공 · 실패) 비워서 다음 열기는 새로 보낸다
 */
const opening = new Map<string, Promise<Opened>>();
export function openOnce(botId: string, deps: Partial<OpenDeps> = {}): Promise<Opened> {
  const going = opening.get(botId);
  if (going) return going;
  const p = openSession(botId, deps).finally(() => { if (opening.get(botId) === p) opening.delete(botId); });
  opening.set(botId, p);
  return p;
}
