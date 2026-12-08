// 입력 폼 초안 — 고객이 치던 값(보내기 전)과 서버가 다시 보낸 값을 합친다.
import { visibleOf } from './cond';

/** 치던 값 · 그 초안을 시작할 때 서버가 준 값 */
export interface Draft { key: string; values: Record<string, string>; codes: Record<string, string>; base: Record<string, string> }

/**
 * 같은 폼이 다시 내려오면 치던 값을 둔다. 다만 서버가 바꾼 칸(말로 채운 칸 · 대화로 미리 채운 칸을 말로 바꾼 것) 중
 * 고객이 초안에서 손대지 않은 칸은 서버 값으로 바꾼다 — 고객이 친 값은 덮어쓰지 않는다
 */
/** 서버가 가린 값인가 — 가림(mask)은 모두 * 를 넣는다(runtime mask.ts) */
export const looksMasked = (v: string | undefined): boolean => !!v && v.includes('*');

export function mergeServer(draft: Draft, server: Record<string, string>): Draft {
  // 고객이 친 값이 있으면 서버가 가린 값으로 덮지 않는다(F-4b)
  const changed = Object.entries(server).filter(([k, v]) => v !== (draft.base[k] ?? '') && (draft.values[k] ?? '') === (draft.base[k] ?? '') && !(looksMasked(v) && draft.values[k]));
  return changed.length ? { ...draft, values: { ...draft.values, ...Object.fromEntries(changed) } } : draft;
}

/**
 * 단계 검증이 고쳐 넣은 칸(adjusted) — 고객이 친 값이어도 서버가 고친 값으로 바꾸고, 그 값을 새 기준(base)으로 삼는다.
 * 기준을 바꿔 두므로 한 번만 바뀌고, 그 뒤 고객이 다시 고치면 그 값이 남는다. 바꿀 것이 없으면 같은 초안을 돌려준다
 */
export function applyAdjusted(draft: Draft, server: Record<string, string>, adjusted: readonly string[] | undefined): Draft {
  // 서버가 가린 값(열린 폼 값도 가려서 온다)으로는 고치지 않는다 — 고객이 친 원문이 남아야 다시 낼 수 있다(F-4b)
  const keys = (adjusted ?? []).filter((k) => k in server && server[k] !== (draft.base[k] ?? '') && !looksMasked(server[k]));
  if (!keys.length) return draft;
  const fixed = Object.fromEntries(keys.map((k) => [k, server[k]]));
  return { ...draft, values: { ...draft.values, ...fixed }, base: { ...draft.base, ...fixed } };
}

/** 폼 칸이 가진 값 이름 — 주소는 상세 · 우편번호까지(FormView 의 keysOf 와 같다) */
const keysOf = (f: { key: string; type: string }): string[] => (f.type === 'address' ? [f.key, `${f.key}_detail`, `${f.key}_zip`] : [f.key]);

/**
 * 채팅 입력으로 말할 때 함께 실을 폼 값(E-4b) — [확인]이 보내는 값과 같은 모양: 보이는 칸만, 친 값이 있는 것만.
 * 엔진은 「말로 보내기」 폼을 보내기 말로 낼 때만 이 값을 쓰고 그 밖에는 버리므로, 폼이 열려 있으면 늘 싣는다
 */
export function formValuesOut(m: { fields: { key: string; type: string; visible?: unknown }[]; fixed?: Record<string, boolean> }, values: Record<string, string>): Record<string, string> {
  const multi = m.fields.filter((f) => f.type === 'checkbox').map((f) => f.key);
  const out: Record<string, string> = {};
  m.fields.filter((f) => visibleOf(f as Parameters<typeof visibleOf>[0], values, {}, m.fixed, multi)).forEach((f) => keysOf(f).forEach((k) => { if (values[k] !== undefined) out[k] = values[k]; }));
  return out;
}
