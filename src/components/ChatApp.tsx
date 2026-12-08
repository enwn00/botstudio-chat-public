'use client';

// 챗봇 페이지(고객 화면). 대화 실행 서비스에 말을 보내고, 받은 메시지를 그린다.
// 시나리오를 실행하는 코드는 이 화면에 없다. 입력 폼에 치는 값만 보내기 전까지 여기서 들고 있는다.
import './rich/chatskin.css';
import { ChartView } from './rich/ChartView';
import { loadResume, saveResume } from '@/lib/resume';
import { saveBrowser, touchBrowser } from '@/lib/browser';
import { hasCustomerTalk, openOnce, startFresh } from '@/lib/open';
import { REAUTH_TEXT, ReauthCard, type ReauthDone } from './ReauthCard';
import { keepPastReplies } from '@/lib/pastReplies';
import Link from 'next/link';
import { Fragment, useEffect, useRef, useState } from 'react';
import { ApiError, dropBrowser, fetchBot, sendInput, startSession, type BotInfo, type ReauthNeeded, type Input, type IntroGuide, type IntroMenu, type View, type ViewMessage } from '@/lib/api';
import { BotFace, Icon } from './icons';
import { faceMood } from '@/lib/mood';
import { isBubbled, skinVars } from './rich/accent';
import { ListView } from './rich/ListView';
import { WebView } from './rich/WebView';

type FormMessage = Extract<ViewMessage, { type: 'form' }>;
import { FormView } from './form/FormView';
import { createQueue } from './form/remote';
import { editedAfter } from '@/lib/edited';
import { applyAdjusted, formValuesOut, mergeServer, type Draft } from '@/lib/draft';
import { firstScreen, guideLines, pickTryItems, waitingText } from '@/lib/firstrun';
import { fitHint } from '@/lib/hint';
/** 기다리는 입력 폼에 고객이 치고 있는 값. key 가 달라지면(다른 폼이 오면) 비운다 */

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (n: number) => String(n).padStart(2, '0');
const dateChip = (d: Date) => `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} (${DOW[d.getDay()]})`;
/** 로고는 http(s) 주소나 이 사이트 경로만 그린다 */
const safeLogo = (url?: string) => (url && /^(https?:\/\/|\/(?!\/))/.test(url) ? url : '');
const clock = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
/** 글자로 받는 항목의 입력칸에 흐리게 보여 줄 적는 법 — 날짜 · 시간은 말로 적으면 서버가 읽는다 */
/** 스킨 글자 크기의 배율 — 목록 · 웹 콘텐츠 안의 관리자 CSS 글자 크기에 곱한다(채팅창 글자 15px 기준) */
const FONT_SCALE: Record<string, number> = { sm: 14 / 15, md: 1, lg: 16.5 / 15 };
const formKey = (m: FormMessage) => m.title + '|' + m.fields.map((f) => f.key).join(',');

/** 입력 칸 폭에 맞는 안내 문구 — 칸보다 길면 짧은 문구(280px 같은 좁은 화면). 칸 크기가 바뀔 때마다 다시 잰다 */
function useFitHint(ref: React.RefObject<HTMLInputElement | null>, text: string): string {
  const [hint, setHint] = useState(text);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ctx = document.createElement('canvas').getContext('2d');
    const update = () => {
      const cs = getComputedStyle(el);
      const width = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (ctx) ctx.font = cs.font;
      setHint(fitHint(text, width, (s) => (ctx ? ctx.measureText(s).width : 0)));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, text]);
  return hint;
}

/** 새 대화 — 탭 토큰과 이 브라우저 기록을 그 대화로 바꾼다(시작 코드 ?start= 는 지금처럼 함께 보낸다) */
const fresh = (botId: string) => startFresh(botId, { startSession: (b) => startSession(b) });

export default function ChatApp({ botId }: { botId: string }) {
  const [info, setInfo] = useState<BotInfo | null>(null);
  const [session, setSession] = useState<{ id: string; view: View } | null>(null);
  const [error, setError] = useState('');
  /** 봇이 없는 주소(404)면 다시 해도 같으므로 [다시 시도] 대신 목록으로 가는 길을 보인다 */
  const [missing, setMissing] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  /** 고객이 보낸 말의 시각(보낸 차례대로) */
  const [stamps, setStamps] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft>({ key: '', values: {}, codes: {}, base: {} });
  /** 서버가 오류를 알려 준 뒤 고객이 다시 손댄 항목 — 그 항목의 지난 오류 문구는 다음에 낼 때까지 숨긴다 */
  const [edited, setEdited] = useState<Record<string, boolean>>({});
  const [menuOpen, setMenuOpen] = useState(false);
  /** 화면 아래 확인 막대 — 대화를 지우거나 하던 입력을 두고 갈 때 한 번 묻는다 */
  const [ask, setAsk] = useState<Ask | null>(null);
  /** 대화가 끝난(상담사에게 넘긴) 순간의 메시지 수 — 끝 안내 줄을 맨 아래가 아니라 그 자리에 둔다. 상담사 연결을 취소했는지 */
  const [endAt, setEndAt] = useState<number | null>(null);
  const [handoffCancelled, setHandoffCancelled] = useState(false);
  /** 서버에 닿지 못한 고객의 말 — 사라지지 않게 말풍선으로 남기고 [다시 보내기]를 붙인다 */
  const [failed, setFailed] = useState<Input | null>(null);
  /** 새 탭에서 연 대화가 인증한 대화 — 지난 말 대신 다시 인증 카드(CHT-37) */
  const [reauth, setReauth] = useState<{ sessionId: string; browserToken: string; need: ReauthNeeded['reauth'] } | null>(null);
  /** 새 탭에서 이 브라우저 기록으로 이어 받았다 — 맨 위 안내 줄(CHT-36). 새로 고침 뒤(탭 토큰 길)에는 없다 */
  const [resumedLine, setResumedLine] = useState(false);
  /** 지금 대화가 이 브라우저 이어 보기 대상인가(그 대화의 id) — [처음으로] · [새 대화 시작]으로 떠날 때 끊는다 */
  const browserSid = useRef<string | null>(null);
  const [today] = useState(() => dateChip(new Date()));
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // 같은 대화에 입력을 한 번에 하나씩 보낸다(보기 조회 · 낸 값 · 나가기 · 말). 받은 응답이 보낼 때의 대화에 대한 것인지는 live 로 견준다
  const [queue] = useState(createQueue);
  const live = useRef<{ id: string; view: View } | null>(null);
  // 보내는 중 잠금 — busy 는 다음 그리기 때 바뀌어, 빠르게 두 번 누르면 둘 다 지나간다. 이 값은 바로 바뀐다
  const sending = useRef(false);
  const show = (next: { id: string; view: View }) => {
    // 같은 대화면 앞 화면의 단추를 지난 단추로 남긴다(버려진 제안이 사라지지 않게)
    const prev = live.current?.id === next.id ? live.current.view : undefined;
    const kept = { ...next, view: keepPastReplies(prev, next.view) };
    const ended = (v?: View) => !!v && !!(v.closed ?? v.ended);
    if (ended(kept.view) && (!prev || !ended(prev))) { setEndAt(kept.view.messages.length); setHandoffCancelled(false); }
    live.current = kept; setSession(kept);
  };

  useEffect(() => {
    let alive = true;
    // 열기는 겹쳐도 요청 하나(openOnce) — 화면이 쓰는 대화와 저장소에 적힌 대화가 늘 같다
    Promise.all([fetchBot(botId), openOnce(botId)])
      .then(([bot, opened]) => {
        if (!alive) return;
        setInfo(bot);
        if (opened.kind === 'reauth') { setReauth({ sessionId: opened.sessionId, browserToken: opened.browserToken, need: opened.need }); return; }
        const started = opened.view;
        const first = { id: started.sessionId, view: started }; live.current = first; setSession(first);
        browserSid.current = opened.browser ? started.sessionId : null;
        setResumedLine(opened.resumed);
        if (started.closed ?? started.ended) setEndAt(started.messages.length);
        if (opened.lost) setNotice('앞에서 하던 대화를 이어 받지 못해 새 대화를 열었어요. 입력하던 것이 있었다면 처음부터 다시 해 주세요.');
      })
      .catch((e: unknown) => { if (alive) { setError(e instanceof Error ? e.message : '잠시 연결이 원활하지 않아요.'); setMissing(e instanceof ApiError && e.status === 404); } });
    return () => { alive = false; };
  }, [botId]);

  // 브라우저 탭 제목은 봇 이름(스킨의 머리줄 이름이 있으면 그것)
  const tabTitle = info ? info.skin.title || info.name : '';
  useEffect(() => { if (tabTitle) document.title = tabTitle; }, [tabTitle]);

  const count = session ? session.view.messages.length : 0;
  const botName = info ? info.skin.title || info.name : '';
  // 입력창 안내 글은 관리자가 저장한 글 그대로(v3 전과 같음)
  const hint = useFitHint(inputRef, info?.skin.placeholder ?? '');
  useEffect(() => { const el = scrollRef.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }); }, [count, notice]);

  // 단계 검증이 고친 칸은 고객이 친 값 대신 고친 값을 칸에 보인다(「확인 후 바뀌었어요」와 같이) — [이전]으로 돌아가도 고친 값.
  // 새 폼 메시지를 처음 그릴 때 한 번 초안을 고친다(FormView 의 seen 과 같은 방식). 아래의 이른 return 보다 앞에 둔다(훅 차례)
  const sv = session?.view;
  const waitMsg = sv?.wait ? sv.messages.find((m) => m.index === sv.wait!.index) : undefined;
  const adjForm = waitMsg?.type === 'form' && waitMsg.adjusted?.length ? waitMsg : undefined;
  const [adjSeen, setAdjSeen] = useState<unknown>(null);
  if (adjForm && adjSeen !== adjForm) { setAdjSeen(adjForm); setDraft((d) => (d.key === formKey(adjForm) ? applyAdjusted(d, adjForm.values, adjForm.adjusted) : d)); }
  if (error) return <Shell title="챗봇"><div className="state"><Icon name="alert" size={28} /><p>{error}</p>{!missing && <button className="obtn" onClick={() => location.reload()}>다시 시도</button>}<Link className="obtn" href="/">챗봇 목록으로</Link></div></Shell>;
  if (!info || (!session && !reauth)) return <Shell title="챗봇"><div className="state"><span className="spinner" aria-label="불러오는 중" /></div></Shell>;

  // 색은 강조색 하나에서 자동 값을 만들고(accent.ts), 관리자가 바꾼 스킨 색 칸 · 둥글기는 그 위에 얹는다(v3 전과 같은 동작)
  const { skin, intro } = info;
  const vars = { ...skinVars(skin), '--fs': ({ sm: 14, md: 15, lg: 16.5 }[skin.fontSize] ?? 15) + 'px' } as React.CSSProperties;
  /** 이어 받은 대화를 그린다 — 새 탭이면 안내 줄 */
  const showResumed = (v: View & { sessionId: string }, browser: boolean) => {
    show({ id: v.sessionId, view: v }); setEndAt((v.closed ?? v.ended) ? v.messages.length : null);
    browserSid.current = browser ? v.sessionId : null; setResumedLine(hasCustomerTalk(v));
  };
  /** 새 대화로 — 다시 인증 카드의 [새 대화 시작] · 다 틀림 · 못 엶 */
  const leaveReauth = async (text: string) => {
    if (busy || sending.current) return;
    sending.current = true; setBusy(true); setNotice('');
    saveBrowser(botId, null);
    try { const f = await fresh(botId); setReauth(null); show({ id: f.view.sessionId, view: f.view }); setEndAt(null); browserSid.current = f.browser ? f.view.sessionId : null; setResumedLine(false); if (text) setNotice(text); }
    catch (e) { setNotice(e instanceof Error ? e.message : '잠시 연결이 원활하지 않아요.'); }
    sending.current = false; setBusy(false);
  };
  const reauthDone = (d: ReauthDone) => {
    if (!reauth) return;
    if (!d.ok) { void leaveReauth(d.failed ? REAUTH_TEXT.failed : ''); return; }
    const v = d.view;
    if (v.resumeToken) saveResume(botId, { sessionId: reauth.sessionId, resumeToken: v.resumeToken });
    const browser = touchBrowser(botId, reauth.sessionId, v.browserUntil);
    setReauth(null);
    showResumed({ ...v, sessionId: reauth.sessionId }, browser);
  };
  if (reauth || !session) {
    return (
      <Shell title={skin.title || info.name} logo={safeLogo(info.logo?.url)} home={false} style={vars}>
        <div className="scroll" ref={scrollRef}>
          {reauth && <ReauthCard sessionId={reauth.sessionId} browserToken={reauth.browserToken} need={reauth.need} busyOutside={busy} onDone={reauthDone} onFresh={() => void leaveReauth('')} />}
          {notice && <p className="sysline err" role="alert">{notice}</p>}
        </div>
      </Shell>
    );
  }

  const { view } = session;

  /** 입력 하나를 보내고 받은 모습으로 바꾼다 */
  const send = async (input: Input) => {
    if (busy || sending.current) return;
    sending.current = true;
    setBusy(true); setNotice(''); setFailed(null);
    if (input.type === 'text' || input.type === 'choice') setStamps((prev) => [...prev, clock()]);
    try {
      // 보기 조회가 오가는 중이면 그것이 끝난 뒤 보낸다(같은 대화의 동시 입력은 409)
      const next = await queue.run(() => sendInput(session.id, input));
      show({ id: session.id, view: next });
      // 이 브라우저 기록의 시각을 늦춘다 — browserUntil 이 없으면(끝난 대화 · 봇이 탭마다 새 대화로 바뀜) 기록을 지운다
      if (browserSid.current === session.id && !touchBrowser(botId, session.id, next.browserUntil)) browserSid.current = null;
      // 새로 받은 오류는 다시 보여 준다(폼 · 단계 [다음]이면 전부, 인증이면 그 항목만)
      setEdited((prev) => editedAfter(input, prev));
      // 폼을 내거나 고르면 고객의 말이 한 줄 더 생긴다 — 그 시각도 남긴다
      setStamps((prev) => { const mine = next.messages.filter((m) => m.type === 'user').length; return prev.length < mine ? [...prev, ...Array<string>(mine - prev.length).fill(clock())] : prev.slice(0, mine); });
    } catch (e) {
      setStamps((prev) => prev.slice(0, view.messages.filter((m) => m.type === 'user').length));
      if (e instanceof ApiError && e.status === 404) setError('대화가 끊겼어요. 다시 시작해 주세요.');
      else {
        setNotice(e instanceof Error ? e.message : '잠시 연결이 원활하지 않아요.');
        if (input.type === 'text' || input.type === 'choice') setFailed(input);
      }
    }
    sending.current = false;
    setBusy(false);
  };
  /**
   * 입력 폼 API 항목의 보기를 부른다 — 화면 전체 「답을 찾고 있어요…」(busy)는 띄우지 않고 그 항목 자리만 바뀐다.
   * 줄을 기다리는 사이 대화가 바뀌었거나(다른 입력의 응답) 폼을 기다리지 않게 됐으면 보내지 않고, 응답이 오는 사이 바뀌었으면 버린다
   */
  const loadOptions = (field: string, values: Record<string, string>) => queue.run(async () => {
    const base = live.current;
    if (!base || base.view.wait?.type !== 'form') return false;
    const next = await sendInput(base.id, { type: 'form_options', field, values });
    if (live.current !== base) return false;
    show({ id: base.id, view: next });
    return true;
  });
  /** 주소 찾기 — 보기 조회와 같은 줄로 보내고, 그 사이 대화가 바뀌었으면 버린다 */
  const searchAddress = (field: string, query: string) => queue.run(async () => {
    const base = live.current;
    if (!base || base.view.wait?.type !== 'form') return false;
    const next = await sendInput(base.id, { type: 'form_address', field, query });
    if (live.current !== base) return false;
    show({ id: base.id, view: next });
    return true;
  });
  // 폼이 열려 있으면 그 칸의 지금 값을 함께 싣는다 — 「말로 보내기」 폼을 「네 보내 주세요」로 낼 때 [확인]처럼 이 값으로 낸다(E-4b)
  const say = (text: string) => { setMenuOpen(false); if (text.trim()) void send(waitingForm ? { type: 'text', text, values: formValuesOut(waitingForm, active.values) } : { type: 'text', text }); };
  /** [처음으로] — 고객이 한 말이 있으면 지우기 전에 묻는다 */
  const askRestart = () => {
    if (!view.messages.some((m) => m.type === 'user')) { void restart(); return; }
    setMenuOpen(false);
    setAsk({ text: '지금까지의 대화를 지우고 처음으로 돌아갈까요?', ok: '처음으로', cancel: '대화 계속하기', run: () => void restart() });
  };
  /** 이어 본 대화의 [새 대화 시작](CHT-36) — 고객이 한 말이 있으면 묻는다 */
  const askFresh = () => {
    if (!view.messages.some((m) => m.type === 'user')) { void restart(); return; }
    setMenuOpen(false);
    setAsk({ text: '지금까지의 대화를 지우고 새로 시작할까요?', ok: REAUTH_TEXT.fresh, cancel: '대화 계속하기', run: () => void restart() });
  };
  const restart = async () => {
    if (busy || sending.current) return;
    sending.current = true;
    setBusy(true); setNotice(''); setAsk(null);
    // 떠나는 대화의 이 브라우저 이어 보기를 끊는다 — 실패해도 새 대화는 연다(대화 자체는 기록 · 통계에 남는다)
    const tab = browserSid.current === session.id ? loadResume(botId) : null;
    if (tab?.sessionId === session.id) void dropBrowser(tab.sessionId, tab.resumeToken).catch(() => undefined);
    try { const f = await fresh(botId); const started = f.view; browserSid.current = f.browser ? started.sessionId : null; setResumedLine(false); show({ id: started.sessionId, view: started }); setStamps([]); setFailed(null); setDraft({ key: '', values: {}, codes: {}, base: {} }); setEdited({}); setMenuOpen(false); }
    catch (e) { setNotice(e instanceof Error ? e.message : '잠시 연결이 원활하지 않아요.'); }
    sending.current = false;
    setBusy(false);
  };

  const waiting = view.wait ? view.messages.find((m) => m.index === view.wait!.index) : undefined;
  const waitingForm = waiting?.type === 'form' ? waiting : undefined;
  /** 빠른 메뉴 — 입력 폼을 채우는 중이면 다른 시나리오로 가기 전에 묻는다(그냥 묻는 말은 답한 뒤 폼으로 돌아오므로 묻지 않는다) */
  const menuSay = (m: IntroMenu) => {
    if (!waitingForm) { say(m.say); return; }
    setMenuOpen(false);
    setAsk({ text: `「${waitingForm.title || '입력 폼'}」 입력 중이에요. 그만두고 「${m.label}」 메뉴로 갈까요?`, ok: '메뉴로 가기', cancel: '계속 입력', run: () => say(m.say) });
  };
  // 다른 폼이 오면 치던 값을 비우고, 같은 폼이면(문서로 답한 뒤 다시 내려온 경우 포함) 치던 값을 그대로 둔다 — 서버가 말로 바꾼 칸은 고객이 손대지 않았으면 서버 값으로
  const active: Draft = waitingForm && draft.key === formKey(waitingForm) ? mergeServer(draft, waitingForm.values) : { key: waitingForm ? formKey(waitingForm) : '', values: waitingForm ? { ...waitingForm.values } : {}, codes: {}, base: waitingForm ? { ...waitingForm.values } : {} };

  /** 고객이 아직 말하지 않은 첫 화면 */
  const screen = firstScreen(intro.use, view.messages);
  const home = !screen.talking;
  // 봇 배경색을 기본값에서 바꾼 스킨만 봇 답을 말풍선으로 — 기본은 말풍선 없는 문서형
  const bubbled = isBubbled(skin.botBg);
  let mine = -1;

  /** 메시지 하나 그리기 — 고객 말의 시각은 보낸 차례(mine)로 짝짓는다 */
  const draw = (m: ViewMessage) => {
    if (m.type === 'user') { mine++; return <div key={m.index} className="row me">{skin.showTime && stamps[mine] && <span className="time">{stamps[mine]}</span>}<div className="bubble">{m.text}</div></div>; }
    if (m.type === 'notice') return <p key={m.index} className="sysline">{m.text}</p>;
    if (m.type === 'form') {
      const markEdited = (key: string) => setEdited((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
      return (
        <div key={m.index} className="row form"><FormView m={m} active={m === waitingForm} busy={busy} edited={edited} send={send} loadOptions={loadOptions} searchAddress={searchAddress} autoKey={`${session.id}:${m.index}`}
          values={active.values} codes={active.codes}
          onValue={(key, v) => { markEdited(key); setDraft((d) => ({ ...active, ...(d.key === active.key ? d : {}), values: { ...(d.key === active.key ? d.values : active.values), [key]: v } })); }}
          onCode={(key, c) => setDraft((d) => ({ ...active, ...(d.key === active.key ? d : {}), codes: { ...(d.key === active.key ? d.codes : {}), [key]: c } }))} /></div>
      );
    }
    if (m.type === 'chart') return <div key={m.index} className="row chart"><ChartView m={m} /></div>;
    if (m.type === 'web') return <div key={m.index} className="row web"><WebView m={m} autoKey={`${session.id}:${m.index}`} /></div>;
    if (m.type === 'list') return <div key={m.index} className="row list"><ListView m={m} waiting={view.wait?.type === 'list' && view.wait.index === m.index} busy={busy} onPick={(index) => void send({ type: 'pick', index })} fontScale={FONT_SCALE[skin.fontSize] ?? 1} /></div>;
    return (
      <div key={m.index} className={'row bot' + (bubbled ? ' bubbled' : '')}>
        <div className="b-id"><BotFace size={28} mood={faceMood(m)} /><b>{botName}</b></div>
        <div className="bubble">{m.text}{(m.sources?.length || m.source) && <span className="src">참고 · {(m.sources?.length ? m.sources : [m.source]).join(' · ')}</span>}</div>
        {m.links && m.links.length > 0 && <div className="links">{m.links.filter((l) => /^https?:\/\//.test(l.url)).map((l) => <a key={l.url + l.label} className="lbtn" href={l.url} target="_blank" rel="noopener noreferrer">{l.label}<Icon name="chevron" size={16} /></a>)}</div>}
        {m.replies && <div className={'replies' + (m.pastReplies || m.stale ? ' past' : '')}>{m.replies.map((r) => <button key={r} type="button" className="obtn" disabled={busy || m.pastReplies || m.stale} aria-disabled={m.pastReplies || m.stale || undefined} onClick={() => void send({ type: 'choice', label: r })}>{r}</button>)}</div>}
      </div>
    );
  };

  const menuButton = (m: IntroMenu) => <button key={m.label} type="button" disabled={busy} onClick={() => menuSay(m)}><span className="mi"><Icon name={m.icon || 'help'} /></span><em>{m.label}</em></button>;

  return (
    <Shell title={botName} logo={safeLogo(info.logo?.url)} home={home} style={vars} onRestart={askRestart}>
      <div className="scroll" ref={scrollRef}>
        {info.notice && <p className="demo-notice" role="note">{info.notice}</p>}
        <div className="datechip">{today}</div>
        {/* 첫 화면(인사 · 바로가기)은 대화가 시작돼도 맨 위에 남긴다 — v3 전과 같은 동작 */}
        {screen.intro && (
          <section className="intro" aria-label="인사">
            <div className="hi">
              <p className="big">{intro.greeting.split('\n').map((line, i) => <span key={i}>{line && line === intro.highlight ? <em>{line}</em> : line}<br /></span>)}</p>
              {intro.sub && <p className="sub">{intro.sub.split('\n').map((line, i) => <span key={i}>{line}<br /></span>)}</p>}
            </div>
            <div className="stage"><BotFace size={136} big /></div>
            {intro.menus.length > 0 && <div className="menus short">{intro.menus.map(menuButton)}</div>}
          </section>
        )}
        {/* 처음 온 사람에게 무엇을 해 보면 되는지 — 고객이 처음 말하면 감춘다(v3 전과 같음) */}
        {screen.guide && <TryGuide menus={intro.use ? intro.menus : []} guide={intro.guide} docs={info.docs} busy={busy} say={say} />}
        {/* 새 탭에서 이 브라우저 기록으로 이어 받았을 때 한 번(CHT-36) — 새로 고침 뒤에는 없다 */}
        {resumedLine && <p className="sysline resumed" role="status">앞에서 나누던 대화를 이어서 보여 드려요. <button type="button" className="linkish" disabled={busy} onClick={askFresh}>{REAUTH_TEXT.fresh}</button></p>}
        {view.messages.map((m, at) => <Fragment key={m.index}>{draw(m)}{(view.closed ?? view.ended) && endAt === at + 1 && <EndLine handoff={!!view.handoff} mock={!!info.handoffMock} cancelled={handoffCancelled} onCancel={() => setHandoffCancelled(true)} />}</Fragment>)}
        {(view.closed ?? view.ended) && (endAt === null || endAt > view.messages.length) && <EndLine handoff={!!view.handoff} mock={!!info.handoffMock} cancelled={handoffCancelled} onCancel={() => setHandoffCancelled(true)} />}
        {/* 문서로 답할 때는 언어 모델이 답을 만드느라 몇 초 걸릴 수 있다 */}
        {busy && <Waiting />}
        {failed && (failed.type === 'text' || failed.type === 'choice') && (
          <div className="row me failed">
            <div className="bubble">{failed.type === 'text' ? failed.text : failed.label}</div>
            <span className="failnote">보내지 못함 · <button type="button" className="linkish" disabled={busy} onClick={() => void send(failed)}>다시 보내기</button> · <button type="button" className="linkish" disabled={busy} onClick={() => setFailed(null)}>지우기</button></span>
          </div>
        )}
        {notice && <p className="sysline err" role="alert">{notice}</p>}
      </div>
      <div className="dock">
        {ask && <AskBar ask={ask} close={() => setAsk(null)} />}
        {menuOpen && (
          <div className="menusheet" id="quick-menu" role="group" aria-label="빠른 메뉴">
            {intro.menus.length > 0
              ? <div className="menus short">{intro.menus.map(menuButton)}</div>
              : <p className="sysline">등록된 빠른 메뉴가 없어요. 궁금한 점을 아래에 입력해 주세요.</p>}
          </div>
        )}
        <div className="quick">
          <button type="button" className="qbtn brand" disabled={busy} onClick={() => say('상담사 연결해 주세요')}><Icon name="headset" size={16} />상담사 연결</button>
          <button type="button" className="qbtn" disabled={busy} onClick={askRestart}><Icon name="home" size={16} />처음으로</button>
        </div>
        <form className="inputbar" onSubmit={(e) => { e.preventDefault(); const el = inputRef.current; if (!el || !el.value.trim() || busy) return; const v = el.value; el.value = ''; say(v); el.focus(); }}>
          <button type="button" className="menubtn" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? '메뉴 닫기' : '메뉴 보기'} aria-expanded={menuOpen} aria-controls="quick-menu"><Icon name={menuOpen ? 'back' : 'plus'} size={20} /><span>메뉴</span></button>
          <input ref={inputRef} placeholder={hint} aria-label="메시지" autoComplete="off" enterKeyHint="send" maxLength={500} />
          <button type="submit" className="send" aria-label="보내기" disabled={busy}><Icon name="send" size={20} /></button>
        </form>
      </div>
    </Shell>
  );
}

/** 첫 화면 둘러보기 — 대화 흐름 · 문서 답 · 하던 일로 돌아오기를 한 번씩 해 보게 한다. 예는 봇의 시작 메뉴에서 고른다. 문구는 봇 설정(intro.guide)을 따른다 */
function TryGuide({ menus, guide, docs, busy, say }: { menus: IntroMenu[]; guide?: IntroGuide; docs?: number; busy: boolean; say: (text: string) => void }) {
  const { flow, question } = pickTryItems(menus);
  const all = guideLines(guide, flow?.label);
  if (!all) return null;
  // 봇에 있는 것만 안내한다 — 시나리오 메뉴가 없으면 「메뉴로 시작하기」 · 「입력하다가 딴 질문하기」를, 공개 문서가 0개면 「그냥 물어보기」를 뺀다
  const lines = { ...all, flow: flow ? all.flow : '', resume: flow ? all.resume : '', ask: docs === 0 ? '' : all.ask };
  if (!lines.flow && !lines.ask && !lines.resume) return null;
  const chip = (m: IntroMenu) => <button type="button" className="trychip" disabled={busy} onClick={() => say(m.say)}>{m.say}</button>;
  return (
    <section className="tryguide" aria-label={lines.title || '이렇게 해 보세요'}>
      {lines.title && <p className="tg-title">{lines.title}</p>}
      <ol>
        {lines.flow && <li><b>메뉴로 시작하기</b><span>{lines.flow}</span>{flow && chip(flow)}</li>}
        {lines.ask && <li><b>그냥 물어보기</b><span>{lines.ask}</span>{question && chip(question)}</li>}
        {lines.resume && <li><b>입력하다가 딴 질문하기</b><span>{lines.resume}</span></li>}
      </ol>
    </section>
  );
}

/** 대화가 끝났을 때의 안내 줄 — 상담사 연결이 흉내(서버의 handoffMock)면 실제 상담사가 붙지 않는다고 밝히고, 연결을 취소할 수 있다 */
function EndLine({ handoff, mock, cancelled, onCancel }: { handoff: boolean; mock: boolean; cancelled: boolean; onCancel: () => void }) {
  if (!handoff) return <p className="sysline">더 궁금하신 점이 있으면 편하게 물어봐 주세요.</p>;
  if (cancelled) return <p className="sysline">상담사 연결을 취소했어요. 궁금한 점은 이어서 물어봐 주세요.</p>;
  return (
    <div className="sysline handoff" role="status">
      <span className="dots" aria-hidden="true"><i /><i /><i /></span>
      <p>상담사 연결을 요청했어요.{mock && <> <b>시연 환경이라 실제 상담사는 연결되지 않아요.</b></>}</p>
      <button type="button" className="obtn" onClick={onCancel}>연결 취소</button>
    </div>
  );
}

/** 확인 막대의 내용 — run 은 [ok]를 눌렀을 때 */
interface Ask { text: string; ok: string; cancel: string; run: () => void }
/** 화면 아래 확인 막대 — 열리면 [ok]에 포커스, Esc 는 취소 */
function AskBar({ ask, close }: { ask: Ask; close: () => void }) {
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { okRef.current?.focus(); }, [ask]);
  return (
    <div className="askbar" role="alertdialog" aria-label="확인" onKeyDown={(e) => { if (e.key === 'Escape') close(); }}>
      <p>{ask.text}</p>
      <div><button type="button" className="obtn" onClick={close}>{ask.cancel}</button><button ref={okRef} type="button" className="obtn pri" onClick={() => { close(); ask.run(); }}>{ask.ok}</button></div>
    </div>
  );
}

/** 답을 기다리는 동안의 말풍선 — 몇 초가 지나면 문구가 바뀌고 지난 초를 보여 준다 */
function Waiting() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => { const started = Date.now(); const t = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000); return () => clearInterval(t); }, []);
  const { text, detail } = waitingText(seconds);
  return (
    <div className="row bot" role="status" aria-live="polite">
      <div className="b-id"><BotFace size={28} mood="wait" /></div>
      <div className="bubble waiting"><span className="dots" aria-hidden="true"><i /><i /><i /></span>{text}{detail && <small className="elapsed">{detail}</small>}</div>
    </div>
  );
}

/** 머리글 — 로고 · 이름, 오른쪽에 처음으로(v3 전처럼 늘 보인다) */
function Shell({ title, logo, home = true, style, onRestart, children }: { title: string; logo?: string; home?: boolean; style?: React.CSSProperties; onRestart?: () => void; children: React.ReactNode }) {
  return (
    <div className="page cs" style={style}>
      <div className={'phone' + (home ? ' home' : '')}>
        <header className={'head' + (home ? '' : ' line')}>
          {/* eslint-disable-next-line @next/next/no-img-element -- 관리자가 올린 로고(크기 모름)를 그대로 그린다 */}
          {logo && <img className="logo" src={logo} alt="" />}
          <div className="id"><b>{title}</b></div>
          {onRestart && <button type="button" className="round" onClick={onRestart} aria-label="처음으로" title="처음으로"><Icon name="refresh" size={18} /></button>}
        </header>
        <main className="sheet">{children}</main>
      </div>
    </div>
  );
}
