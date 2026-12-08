// 다시 인증 카드(CHT-37)의 문구와 응답 다루기 — 화면 없이 시험한다(그리기는 components/ReauthCard.tsx).
import { ApiError, isReauth, type ReauthStep, type Resumed } from './api';

export type ReauthStepView = ReauthStep['reauth'];
export const REAUTH_TEXT = {
  title: '본인 인증을 한 대화예요',
  body: '이 기기에서 이어 보려면 다시 인증해 주세요.',
  failed: '인증하지 못해 새 대화를 열었어요.',
  fresh: '새 대화 시작',
};

/** 결과 — 통과(지난 말) · 다 틀림(410) · 못 엶(404) */
export type ReauthDone = { ok: true; view: Resumed } | { ok: false; failed: boolean };

/** 서버 응답 · 오류를 카드가 다룰 모양으로 — 화면 없이 시험한다. 틀렸을 때 문장에는 서버가 남은 횟수를 넣어 준다 */
export function reauthOutcome(r: Resumed | ReauthStep | ApiError): { done?: ReauthDone; step?: ReauthStepView; error?: string; left?: number } {
  if (r instanceof ApiError) {
    if (r.status === 410) return { done: { ok: false, failed: true } };
    if (r.status === 404) return { done: { ok: false, failed: false } };
    return { error: r.message, ...(r.left !== undefined ? { left: r.left } : {}) };
  }
  if (isReauth(r)) return { step: r.reauth, left: r.reauth.left };
  return { done: { ok: true, view: r } };
}

