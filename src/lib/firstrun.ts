// 처음 온 사람을 위한 화면 도움 — 「무엇을 눌러 볼지」 안내와 답을 기다리는 동안의 문구.
// 새 데이터는 쓰지 않는다. 봇 설정에 이미 있는 시작 메뉴(인사말의 menus)에서 예를 고른다.
import type { IntroGuide, IntroMenu } from './api';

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

/** 안내 카드 기본 문구 — 서버에 guide 가 없는 봇(설정 전 · 서버가 아직 모르는 때)은 이 문구로 보인다 */
export const GUIDE_DEFAULTS: IntroGuide = {
  use: true,
  title: '처음이라면 이렇게 해 보세요',
  flow: '단계별로 물어보며 신청까지 도와드려요.',
  ask: '등록된 안내 문서에서 찾아 근거와 함께 답해요.',
  resume: '입력 중에 궁금한 걸 물어보면, 답한 뒤 하던 입력으로 돌아와요.',
};
export interface GuideLines { title: string; flow: string; ask: string; resume: string }

/**
 * 안내 카드에 보일 문구 — 숨기면 null. guide 가 없으면 기본 문구이고, 대화 흐름 예가 있으면 셋째 줄 앞에 「○○ 입력 중에」를 붙인다(지금까지의 문구).
 * guide 가 있으면 적은 그대로 쓰고(셋째 줄이 기본 문구와 같으면 앞말을 붙임) 비운 줄은 빈 문자열(그 줄을 숨김). 세 줄이 모두 비면 카드를 숨긴다
 */
export function guideLines(guide: Partial<IntroGuide> | null | undefined, flowLabel?: string): GuideLines | null {
  if (!guide || typeof guide !== 'object') {
    const d = GUIDE_DEFAULTS;
    return { title: d.title, flow: d.flow, ask: d.ask, resume: flowLabel ? `「${flowLabel}」 ${d.resume}` : d.resume };
  }
  if (guide.use === false) return null;
  const s = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const out = { title: s(guide.title), flow: s(guide.flow), ask: s(guide.ask), resume: s(guide.resume) };
  // 서버는 guide 를 늘 채워 보낸다 — 셋째 줄이 기본 문구 그대로면 지금처럼 시나리오 메뉴 이름을 앞에 붙인다
  if (flowLabel && out.resume === GUIDE_DEFAULTS.resume) out.resume = `「${flowLabel}」 ${out.resume}`;
  return out.flow || out.ask || out.resume ? out : null;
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

/** 첫 화면에서 무엇을 보일지 — 인사 · 바로가기는 대화가 시작돼도 맨 위에 남기고(v3 전과 같은 동작), 둘러보기 안내는 고객이 처음 말하기 전까지만 보인다 */
export function firstScreen(introUse: boolean, messages: { type: string }[]): { intro: boolean; guide: boolean; talking: boolean } {
  const talking = messages.some((m) => m.type === 'user');
  return { intro: introUse, guide: !talking, talking };
}
