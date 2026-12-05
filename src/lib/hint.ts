// 입력 칸 안내 문구(placeholder) 고르기. placeholder 는 줄바꿈이 안 돼서 칸보다 길면 끝이 잘린다.
// 280px 같은 좁은 화면에서는 관리자가 정한 문구가 칸에 안 들어가므로 짧은 문구로 바꿔 보여 준다.

/** 칸에 안 들어갈 때 대신 보여 줄 짧은 문구 */
export const SHORT_HINT = '메시지 입력';

/** 문구가 칸 폭 안에 들어가면 그대로, 아니면 짧은 문구. 폭을 아직 모르면(0) 그대로 둔다 */
export function fitHint(text: string, width: number, measure: (s: string) => number): string {
  if (!text || width <= 0) return text;
  return measure(text) <= width ? text : SHORT_HINT;
}
