// 버려진 제안 · 지난 보기 단추 — 실행 서비스는 기다림을 버리면 그 말의 replies 를 빼고 보낸다.
// 화면은 앞서 받은 단추를 회색으로 남겨, 고객이 무엇을 제안받았는지 보이게 한다(누를 수는 없다).
import type { View } from './api';

/** 같은 대화의 앞 화면에 있던 단추를 replies 가 빠진 같은 말에 「지난 단추」로 붙인다 */
export function keepPastReplies(prev: View | undefined, next: View): View {
  if (!prev) return next;
  const before = new Map(prev.messages.flatMap((m) => (m.type === 'bot' && m.replies?.length ? [[m.index, m.replies] as const] : [])));
  if (!before.size) return next;
  let changed = false;
  const messages = next.messages.map((m) => {
    if (m.type !== 'bot' || m.replies?.length) return m;
    const r = before.get(m.index);
    if (!r) return m;
    changed = true;
    return { ...m, replies: r, pastReplies: true };
  });
  return changed ? { ...next, messages } : next;
}
