// 봇 차례 나누기 — 고객 말이나 안내 줄 다음에 오는 봇 쪽 메시지(답 · 폼 · 목록 · 웹 · 차트)가 차례의 첫머리다.
// 채팅창은 첫머리에만 봇 얼굴 · 이름 · AI 를 붙인다.

/** 봇 쪽이 아닌 메시지 */
const PEOPLE = new Set(['user', 'notice']);

/** 차례의 첫머리인 메시지의 자리(배열 순번)와, 마지막 메시지가 봇 쪽인지 */
export function botTurns(messages: { type: string }[]): { starts: Set<number>; lastIsBot: boolean } {
  const starts = new Set<number>();
  let bot = false;
  messages.forEach((m, at) => {
    if (PEOPLE.has(m.type)) { bot = false; return; }
    if (!bot) starts.add(at);
    bot = true;
  });
  return { starts, lastIsBot: bot };
}
