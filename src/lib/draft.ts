// 입력 폼 초안 — 고객이 치던 값(보내기 전)과 서버가 다시 보낸 값을 합친다.

/** 치던 값 · 그 초안을 시작할 때 서버가 준 값 */
export interface Draft { key: string; values: Record<string, string>; codes: Record<string, string>; base: Record<string, string> }

/**
 * 같은 폼이 다시 내려오면 치던 값을 둔다. 다만 서버가 바꾼 칸(말로 채운 칸 · 대화로 미리 채운 칸을 말로 바꾼 것) 중
 * 고객이 초안에서 손대지 않은 칸은 서버 값으로 바꾼다 — 고객이 친 값은 덮어쓰지 않는다
 */
export function mergeServer(draft: Draft, server: Record<string, string>): Draft {
  const changed = Object.entries(server).filter(([k, v]) => v !== (draft.base[k] ?? '') && (draft.values[k] ?? '') === (draft.base[k] ?? ''));
  return changed.length ? { ...draft, values: { ...draft.values, ...Object.fromEntries(changed) } } : draft;
}

/**
 * 단계 검증이 고쳐 넣은 칸(adjusted) — 고객이 친 값이어도 서버가 고친 값으로 바꾸고, 그 값을 새 기준(base)으로 삼는다.
 * 기준을 바꿔 두므로 한 번만 바뀌고, 그 뒤 고객이 다시 고치면 그 값이 남는다. 바꿀 것이 없으면 같은 초안을 돌려준다
 */
export function applyAdjusted(draft: Draft, server: Record<string, string>, adjusted: readonly string[] | undefined): Draft {
  const keys = (adjusted ?? []).filter((k) => k in server && server[k] !== (draft.base[k] ?? ''));
  if (!keys.length) return draft;
  const fixed = Object.fromEntries(keys.map((k) => [k, server[k]]));
  return { ...draft, values: { ...draft.values, ...fixed }, base: { ...draft.base, ...fixed } };
}
