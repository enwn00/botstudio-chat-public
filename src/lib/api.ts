// 대화 실행 서비스(botstudio-runtime)의 대화 API.
// 브라우저는 이 앱의 /runtime/v1/* 를 부르고 Next.js 가 실행 서비스로 넘긴다(next.config.ts).
// 이 화면에는 그래프도 엔진도 없다 — 말을 보내고, 봇이 한 말과 지금 기다리는 것을 받아 그리기만 한다.
import type { ListMessage } from '@/components/rich/ListView';
import type { WebMessage } from '@/components/rich/WebView';
import type { ChartMessage } from '@/components/rich/ChartView';

export interface Skin {
  preset: string; brand: string; headerBg: string; headerFg: string; sheetBg: string;
  botBg: string; botFg: string; meBg: string; meFg: string;
  radius: number; fontSize: 'sm' | 'md' | 'lg'; avatar: string; title: string; showTime: boolean; placeholder: string;
}
export interface IntroMenu { label: string; say: string; icon?: string }
/** 첫 화면 안내 카드(「처음이라면 이렇게 해 보세요」) — 관리자 봇 설정에서 바꾼다. 없으면 기본 문구, 비운 줄은 숨긴다 */
export interface IntroGuide { use: boolean; title: string; flow: string; ask: string; resume: string }
export interface Intro { use: boolean; greeting: string; highlight: string; sub: string; menus: IntroMenu[]; guide?: IntroGuide }

/** 채팅창을 그리는 데 필요한 것 */
/** notice 는 공개 데모에서 띄우는 안내(실행 서비스의 DEMO_NOTICE). 없으면 띄우지 않는다 */
/** docs 는 공개된 지식 문서 수(서버가 알려 줄 때만) — 0 이면 첫 화면 안내에서 「문서에서 찾아 답해요」를 뺀다.
 *  handoffMock 은 상담사 연결이 흉내인지 — true 일 때만 「시연 환경이라 실제 상담사는 연결되지 않아요」를 보인다 */
/** logo 는 머리글 로고(실행 서비스가 내주는 그림 주소와 크기). 없으면 null 이거나 빠진다 */
export interface BotLogo { url: string; width: number; height: number }
export interface BotInfo { id: string; name: string; release: number; skin: Skin; intro: Intro; notice?: string; docs?: number; handoffMock?: boolean; logo?: BotLogo | null }
/** public 은 고객에게 내놓은 봇인지(실행 서비스가 정한다 — 웹 채팅 채널이 있는 봇) */
export interface BotCard { id: string; name: string; channels: string[]; public: boolean }

/** 폼의 verify[항목].testCode — 문자를 보내지 않는 시험 방식에서 서버가 실어 주는 인증번호. 화면이 그대로 보여 준다(실제 발송기가 붙으면 오지 않는다) */
import type { FormMessage } from '@/components/form/FormView';

export type ViewMessage =
  | { index: number; type: 'user'; text: string }
  /** source 는 대표 근거, sources 는 답이 인용한 근거 전부(문서로 답했을 때) */
  | { index: number; type: 'bot'; text: string; source?: string; sources?: string[]; replies?: string[]; /** 다시 불러온 대화의 지난 보기(서버 표시) */ stale?: boolean; suggest?: boolean; /** 답하지 못한 말 — 봇 얼굴을 「못 찾음」 표정으로 */ miss?: boolean; /** 화면이 붙임 — 버려진 · 지난 보기 단추(회색, 누를 수 없음) */ pastReplies?: boolean; links?: { label: string; url: string }[] }
  | { index: number; type: 'notice'; text: string }
  /** 입력 폼 — 그리기는 components/form/FormView.tsx(관리자 화면과 같은 사본) */
  | FormMessage
  /** 목록 — 관리자가 정한 틀로 그린 카드와 범위를 묶은 CSS(원래 항목 값은 오지 않는다). 그리기는 components/rich/ListView.tsx */
  | ListMessage
  | WebMessage
  | ChartMessage;

/** 대화의 지금 모습 — 메시지 전체와, 고객의 답을 기다리는 메시지(wait.index 는 메시지의 index 값) */
export interface View {
  messages: ViewMessage[];
  wait: { type: 'choice' | 'confirm' | 'form' | 'list'; index: number } | null;
  /** 진행 중인 흐름이 없다 */
  ended: boolean;
  /** 시나리오(또는 상담사 연결)를 끝까지 마쳤다. 문서 답처럼 한 번 답하고 만 것은 아니다. 예전 실행 서비스는 주지 않는다 */
  closed?: boolean;
  /** 상담사에게 넘기며 끝났다(시나리오 안의 상담사 연결도). 예전 실행 서비스는 주지 않는다 */
  handoff?: boolean;
}

export type Input =
  /** values — 열린 폼 칸의 지금 값(form 입력과 같은 모양). 「말로 보내기」 폼을 말로 낼 때만 엔진이 쓰고, 그 밖에는 버린다(E-4b) */
  | { type: 'text'; text: string; values?: Record<string, string> }
  | { type: 'choice'; label: string }
  | { type: 'form'; values: Record<string, string> }
  /** 단계형 폼의 [다음] — 그 단계만 검사하고 다음 단계로(변수는 저장하지 않음). values 는 폼 전체 값 */
  | { type: 'form_step'; step: number; values: Record<string, string> }
  | { type: 'form_exit' }
  | { type: 'send_code'; field: string; phone: string }
  | { type: 'check_code'; field: string; code: string }
  /** 입력 폼의 API 항목 보기를 부른다 — values 는 그 항목이 쓰는 이 폼 항목 값(remoteInputs). 폼 값은 바뀌지 않는다 */
  | { type: 'form_options'; field: string; values: Record<string, string> }
  /** 입력 폼 주소 항목의 주소 찾기 — 조회만(폼 값 · 변수는 바뀌지 않음). 검색어는 서버가 남기지 않는다 */
  | { type: 'form_address'; field: string; query: string }
  /** 입력 폼 목록 항목의 줄을 고른다 — 고른 줄은 서버가 정한다. values 는 폼 전체 값(누르면 제출 · 다음 단계면 그 값으로 처리) */
  | { type: 'form_pick'; field: string; index: number; values: Record<string, string> }
  /** 흉내 본인인증 — 창 열기(거래 시작) · 창의 끝 신호나 닫힘을 알림 */
  | { type: 'idv_start'; field: string; values?: Record<string, string> }
  | { type: 'idv_status'; field: string; closed?: boolean }
  | { type: 'pick'; index: number };

/** 서버가 거절했다. status 409 는 「지금은 받을 수 없는 입력」, 404 는 없는 봇 · 끊긴 대화 */
export class ApiError extends Error {
  status: number;
  /** 다시 인증이 틀렸을 때(422 · 410) 남은 횟수 */
  left?: number;
  constructor(status: number, message: string, left?: number) { super(message); this.status = status; if (left !== undefined) this.left = left; }
}

async function call<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown, extra: Record<string, string> = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch('/runtime/v1' + path, {
      method, cache: 'no-store',
      headers: { Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...extra },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, '잠시 연결이 원활하지 않아요. 조금 뒤에 다시 시도해 주세요.');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, typeof json?.message === 'string' ? json.message : `잠시 연결이 원활하지 않아요. (${res.status})`, typeof json?.left === 'number' ? json.left : undefined);
  return json as T;
}

export const fetchBots = () => call<BotCard[]>('GET', '/bots');
export const fetchBot = (botId: string) => call<BotInfo>('GET', '/bots/' + encodeURIComponent(botId));
/** 새 대화 — resumeToken 은 새로 고친 뒤 이 대화를 이어 받을 때만 쓴다(주소 · 콘솔에 남기지 않는다) */
/** 시작 코드 — 챗봇 주소의 ?start=… . 실행 서비스가 그 코드의 시나리오로 대화를 연다(맞는 것이 없으면 기본 시작 인사) */
export const startCodeOfUrl = (): string => (typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('start')?.trim() ?? '');
/**
 * 고객 식별 토큰 — 고객사 서버가 서명해 챗봇 주소의 #ct=… 로 넘긴다(# 뒤는 서버 기록에 남지 않는다).
 * 처음 읽을 때 주소에서 지우고(공유 · 방문 기록에 남지 않게) 이 창의 메모리에만 둔다 — [새 대화]도 같은 토큰으로 연다. 검증은 실행 서비스가 한다
 */
let heldCustomerToken = '';
export function customerTokenOfUrl(): string {
  if (heldCustomerToken || typeof window === 'undefined') return heldCustomerToken;
  const hash = new URLSearchParams(String(window.location.hash ?? '').replace(/^#/, ''));
  if (!hash.has('ct')) return '';
  const token = hash.get('ct')?.trim() ?? '';
  heldCustomerToken = token.length <= 600 ? token : '';
  hash.delete('ct');
  const rest = hash.toString();
  window.history?.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${rest ? `#${rest}` : ''}`);
  return heldCustomerToken;
}
export const startSession = (botId: string, startCode = startCodeOfUrl(), customerToken = customerTokenOfUrl()) =>
  call<View & { sessionId: string; release: number; resumeToken?: string; browserToken?: string; browserUntil?: string }>('POST', `/bots/${encodeURIComponent(botId)}/sessions`, { ...(startCode ? { startCode } : {}), ...(customerToken ? { customerToken } : {}) });
/** 새로 고친 뒤 대화 이어 받기 — 토큰이 틀리거나 대화가 없거나 오래됐으면 404 */
export const resumeSession = (sessionId: string, token: string) => call<View & { sessionId: string; release: number }>('GET', `/sessions/${encodeURIComponent(sessionId)}`, undefined, { 'X-Resume-Token': token });
/** 입력 — browserUntil 은 이 브라우저에서 이어 보는 봇이고 대화가 끝나지 않았을 때만 온다 */
export const sendInput = (sessionId: string, input: Input) => call<View & { browserUntil?: string }>('POST', `/sessions/${encodeURIComponent(sessionId)}/input`, input);

/* ── 이 브라우저에서 이어 보기(CH-1) ── */
/** 이어 받은 대화 — resumeToken 은 이 탭의 새 탭 토큰(그 뒤 새로 고침은 이것으로) */
export type Resumed = View & { sessionId: string; release: number; resumeToken?: string; browserUntil?: string };
/** 인증한 대화라 지난 말 대신 다시 인증을 청한다. hint 는 가운데를 가린 번호(휴대폰일 때) */
export interface ReauthNeeded { sessionId: string; reauth: { kind: 'phone' | 'idv'; hint?: string } }
/** 다시 인증 진행 — send 뒤(sent · until · testCode), idv 뒤(state open · url), idv_status 가 아직 끝나지 않음(open · cancel · expired) */
export interface ReauthStep { sessionId: string; reauth: { kind: 'phone' | 'idv'; hint?: string; sent?: true; until?: string; testCode?: string; state?: 'open' | 'cancel' | 'expired'; url?: string; left: number } }
export type ReauthInput = { type: 'send' } | { type: 'check'; code: string } | { type: 'idv' } | { type: 'idv_status'; closed?: boolean };
export const isReauth = (r: Resumed | ReauthNeeded | ReauthStep): r is ReauthNeeded | ReauthStep => 'reauth' in r && !!r.reauth;
/** 고객 식별 토큰은 메모리에 든 것만 헤더로(주소 · 저장소에는 두지 않는다) */
const browserHeaders = (browserToken: string, customerToken: string): Record<string, string> => ({ 'X-Browser-Token': browserToken, ...(customerToken ? { 'X-Customer-Token': customerToken } : {}) });
/** 새 탭에서 브라우저 토큰으로 이어 받기 — 어긋나면 404 한 문장 */
export const resumeBrowser = (sessionId: string, browserToken: string, customerToken = customerTokenOfUrl()) =>
  call<Resumed | ReauthNeeded>('GET', `/sessions/${encodeURIComponent(sessionId)}`, undefined, browserHeaders(browserToken, customerToken));
/** 다시 인증 — 틀림 422(left), 다 틀림 410(브라우저 토큰이 지워짐), 못 엶 404 */
export const reauthSession = (sessionId: string, browserToken: string, input: ReauthInput, customerToken = customerTokenOfUrl()) =>
  call<Resumed | ReauthStep>('POST', `/sessions/${encodeURIComponent(sessionId)}/reauth`, input, browserHeaders(browserToken, customerToken));
/** [새 대화 시작] · [처음으로]로 떠날 때 옛 대화의 브라우저 이어 보기를 끊는다(대화는 남는다). 이미 없어도 204 */
export const dropBrowser = (sessionId: string, resumeToken: string) => call<unknown>('DELETE', `/sessions/${encodeURIComponent(sessionId)}/browser`, undefined, { 'X-Resume-Token': resumeToken });
