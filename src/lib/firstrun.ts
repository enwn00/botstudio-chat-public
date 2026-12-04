// 처음 온 사람을 위한 화면 도움 — 「무엇을 눌러 볼지」 안내와 답을 기다리는 동안의 문구.
// 새 데이터는 쓰지 않는다. 봇 설정에 이미 있는 시작 메뉴(인사말의 menus)에서 예를 고른다.
import type { IntroMenu } from './api';

/** 사람에게 넘기는 메뉴 — 둘러보기 예로 쓰지 않는다 */
const isHandoff = (m: IntroMenu) => /상담사|상담원/.test(m.say + m.label);
/** 물음표로 끝나는 말은 문서에서 찾아 답하는 질문으로 본다(「주차 되나요?」), 아니면 대화 흐름을 여는 말(「회의실 예약하고 싶어요」) */
const isQuestion = (m: IntroMenu) => /[?？]\s*$/.test(m.say);

export interface TryItems {
  /** 대화 흐름(시나리오)을 여는 메뉴 */
  flow?: IntroMenu;
  /** 문서 답을 받는 질문 메뉴 */
  question?: IntroMenu;
}

/** 시작 메뉴에서 「눌러 볼 것」 두 가지를 고른다 — 없으면 비운다(그 줄은 글로만 안내) */
export function pickTryItems(menus: IntroMenu[]): TryItems {
  const usable = menus.filter((m) => m.say.trim() && !isHandoff(m));
  return { flow: usable.find((m) => !isQuestion(m)), question: usable.find(isQuestion) };
}

/**
 * 답을 기다린 초에 따라 보일 문구. 문서 답은 언어 모델이 답을 쓰느라 10~20초 걸릴 수 있어서,
 * 시간이 지나면 문구를 바꾸고 지난 초를 보여 「멈춘 게 아니다」를 알린다.
 */
export function waitingText(seconds: number): { text: string; detail?: string } {
  if (seconds < 4) return { text: '답을 찾고 있어요…' };
  if (seconds < 10) return { text: '자료를 찾아 답을 쓰고 있어요…', detail: `${seconds}초` };
  return { text: '아직 답을 쓰고 있어요. 자세한 답은 20초쯤 걸리기도 해요.', detail: `${seconds}초` };
}
