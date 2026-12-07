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
