'use client';

// 챗봇 페이지(고객 화면). 대화 실행 서비스에 말을 보내고, 받은 메시지를 그린다.
// 시나리오를 실행하는 코드는 이 화면에 없다. 입력 폼에 치는 값만 보내기 전까지 여기서 들고 있는다.
import { useEffect, useRef, useState } from 'react';
import { ApiError, fetchBot, sendInput, startSession, type BotInfo, type FieldSpec, type Input, type View, type ViewMessage } from '@/lib/api';
import { BotFace, Icon } from './icons';

type FormMessage = Extract<ViewMessage, { type: 'form' }>;
type ListMessage = Extract<ViewMessage, { type: 'list' }>;
/** 기다리는 입력 폼에 고객이 치고 있는 값. key 가 달라지면(다른 폼이 오면) 비운다 */
interface Draft { key: string; values: Record<string, string>; codes: Record<string, string> }

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (n: number) => String(n).padStart(2, '0');
const dateChip = (d: Date) => `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} (${DOW[d.getDay()]})`;
const clock = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
/** 글자로 받는 항목의 입력칸에 흐리게 보여 줄 적는 법 — 날짜 · 시간은 말로 적으면 서버가 읽는다 */
const FIELD_HINTS: Record<string, string> = { bizno: '숫자 10자리', date: '내일, 12월 3일', time: '오후 2시, 14:30' };
const formKey = (m: FormMessage) => m.title + '|' + m.fields.map((f) => f.key).join(',');
/** 「앞 항목이 ○○일 때만 보인다」 — 치는 동안은 화면에서 판단하고, 낼 때 서버가 다시 본다 */
const visible = (f: FieldSpec, values: Record<string, string>) => {
  if (!f.visible || !f.visible.target) return true;
  const v = values[f.visible.target] || '';
  return f.visible.op === 'ne' ? v !== f.visible.value : f.visible.op === 'eq' ? v === f.visible.value : true;
};

export default function ChatApp({ botId }: { botId: string }) {
  const [info, setInfo] = useState<BotInfo | null>(null);
  const [session, setSession] = useState<{ id: string; view: View } | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  /** 고객이 보낸 말의 시각(보낸 차례대로) */
  const [stamps, setStamps] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft>({ key: '', values: {}, codes: {} });
  /** 서버가 오류를 알려 준 뒤 고객이 다시 손댄 항목 — 그 항목의 지난 오류 문구는 다음에 낼 때까지 숨긴다 */
  const [edited, setEdited] = useState<Record<string, boolean>>({});
  const [menuOpen, setMenuOpen] = useState(false);
  const [today] = useState(() => dateChip(new Date()));
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([fetchBot(botId), startSession(botId)])
      .then(([bot, started]) => { if (alive) { setInfo(bot); setSession({ id: started.sessionId, view: started }); } })
      .catch((e: unknown) => { if (alive) setError(e instanceof Error ? e.message : '잠시 연결이 원활하지 않아요.'); });
    return () => { alive = false; };
  }, [botId]);

  const count = session ? session.view.messages.length : 0;
  useEffect(() => { const el = scrollRef.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }); }, [count, notice]);

  if (error) return <Shell title="챗봇"><div className="state"><Icon name="alert" size={28} /><p>{error}</p><button className="obtn" onClick={() => location.reload()}>다시 시도</button></div></Shell>;
  if (!info || !session) return <Shell title="챗봇"><div className="state"><span className="spinner" aria-label="불러오는 중" /></div></Shell>;

  const { skin, intro } = info, { view } = session;

  /** 입력 하나를 보내고 받은 모습으로 바꾼다 */
  const send = async (input: Input) => {
    if (busy) return;
    setBusy(true); setNotice('');
    if (input.type === 'text' || input.type === 'choice') setStamps((prev) => [...prev, clock()]);
    try {
      const next = await sendInput(session.id, input);
      setSession({ id: session.id, view: next });
      // 새로 받은 오류는 다시 보여 준다(폼을 냈으면 전부, 인증이면 그 항목만)
      if (input.type === 'form') setEdited({});
      else if (input.type === 'send_code' || input.type === 'check_code') setEdited((prev) => ({ ...prev, [input.field]: false }));
      // 폼을 내거나 고르면 고객의 말이 한 줄 더 생긴다 — 그 시각도 남긴다
      setStamps((prev) => { const mine = next.messages.filter((m) => m.type === 'user').length; return prev.length < mine ? [...prev, ...Array<string>(mine - prev.length).fill(clock())] : prev.slice(0, mine); });
    } catch (e) {
      setStamps((prev) => prev.slice(0, view.messages.filter((m) => m.type === 'user').length));
      if (e instanceof ApiError && e.status === 404) setError('대화가 끊겼어요. 다시 시작해 주세요.');
      else setNotice(e instanceof Error ? e.message : '잠시 연결이 원활하지 않아요.');
    }
    setBusy(false);
  };
  const say = (text: string) => { setMenuOpen(false); if (text.trim()) void send({ type: 'text', text }); };
  const restart = async () => {
    if (busy) return;
    setBusy(true); setNotice('');
    try { const started = await startSession(botId); setSession({ id: started.sessionId, view: started }); setStamps([]); setDraft({ key: '', values: {}, codes: {} }); setEdited({}); setMenuOpen(false); }
    catch (e) { setNotice(e instanceof Error ? e.message : '잠시 연결이 원활하지 않아요.'); }
    setBusy(false);
  };

  const waiting = view.wait ? view.messages.find((m) => m.index === view.wait!.index) : undefined;
  const waitingForm = waiting?.type === 'form' ? waiting : undefined;
  // 다른 폼이 오면 치던 값을 비우고, 같은 폼이면(문서로 답한 뒤 다시 내려온 경우 포함) 치던 값을 그대로 둔다
  const active: Draft = waitingForm && draft.key === formKey(waitingForm) ? draft : { key: waitingForm ? formKey(waitingForm) : '', values: waitingForm ? { ...waitingForm.values } : {}, codes: {} };

  const vars = { '--brand': skin.brand, '--header-bg': skin.headerBg, '--header-fg': skin.headerFg, '--sheet-bg': skin.sheetBg, '--bot-bg': skin.botBg, '--bot-fg': skin.botFg, '--me-bg': skin.meBg, '--me-fg': skin.meFg, '--radius': skin.radius + 'px', '--fs': ({ sm: 14, md: 15, lg: 16.5 }[skin.fontSize] ?? 15) + 'px' } as React.CSSProperties;
  let mine = -1;

  return (
    <Shell title={skin.title || info.name} style={vars} onRestart={() => void restart()}>
      <div className="scroll" ref={scrollRef}>
        {info.notice && <p className="demo-notice" role="note">{info.notice}</p>}
        <div className="datechip">{today}</div>
        {intro.use && (
          <section className="intro" aria-label="인사">
            <div className="hello">
              <div>
                <p className="big">{intro.greeting.split('\n').map((line, i) => <span key={i}>{line && line === intro.highlight ? <em>{line}</em> : line}<br /></span>)}</p>
                <p className="sub">{intro.sub.split('\n').map((line, i) => <span key={i}>{line}<br /></span>)}</p>
              </div>
              <BotFace size={84} />
            </div>
            {intro.menus.length > 0 && (
              <div className="menus">
                {intro.menus.map((m) => <button key={m.label} type="button" disabled={busy} onClick={() => say(m.say)}><span className="mi"><Icon name={m.icon || 'help'} /></span>{m.label}</button>)}
              </div>
            )}
          </section>
        )}
        {view.messages.map((m) => {
          if (m.type === 'user') { mine++; return <div key={m.index} className="row me">{skin.showTime && stamps[mine] && <span className="time">{stamps[mine]}</span>}<div className="bubble">{m.text}</div></div>; }
          if (m.type === 'notice') return <p key={m.index} className="sysline">{m.text}</p>;
          if (m.type === 'form') return <FormCard key={m.index} m={m} waiting={m === waitingForm} draft={active} setDraft={setDraft} edited={edited} markEdited={(key) => setEdited((prev) => (prev[key] ? prev : { ...prev, [key]: true }))} busy={busy} send={send} />;
          if (m.type === 'list') return <ListCard key={m.index} m={m} busy={busy} send={send} />;
          return (
            <div key={m.index} className="row bot">
              <BotFace size={34} />
              <div className="bubble">{m.text}{(m.sources?.length || m.source) && <span className="src">근거 · {(m.sources?.length ? m.sources : [m.source]).join(' · ')}</span>}</div>
              {m.links && m.links.length > 0 && <div className="links">{m.links.filter((l) => /^https?:\/\//.test(l.url)).map((l) => <a key={l.url + l.label} className="lbtn" href={l.url} target="_blank" rel="noopener noreferrer">{l.label}<Icon name="chevron" size={16} /></a>)}</div>}
              {m.replies && <div className="replies">{m.replies.map((r) => <button key={r} type="button" className="obtn" disabled={busy} onClick={() => void send({ type: 'choice', label: r })}>{r}</button>)}</div>}
            </div>
          );
        })}
        {/* 문서로 답할 때는 언어 모델이 답을 만드느라 몇 초 걸릴 수 있다 */}
        {busy && <div className="row bot" aria-live="polite"><BotFace size={34} /><div className="bubble waiting">답을 찾고 있어요…</div></div>}
        {/* 시나리오를 끝까지 마쳤을 때만 알린다 — 문서 답 · 간편 답변처럼 한 번 답하고 만 것에는 띄우지 않는다. 상담사에게 넘겼으면 「마쳤어요」가 아니라 넘겼다고 알린다 */}
        {(view.closed ?? view.ended) && <p className="sysline">{view.handoff ? '상담사에게 연결을 요청했어요. 더 궁금한 점은 아래에 입력해 주세요.' : '대화를 마쳤어요. 더 궁금한 점이 있으면 아래에 입력해 주세요.'}</p>}
        {notice && <p className="sysline err" role="alert">{notice}</p>}
      </div>
      <div className="dock">
        {menuOpen && (
          <div className="menusheet" id="quick-menu" role="group" aria-label="빠른 메뉴">
            {intro.menus.length > 0
              ? <div className="menus">{intro.menus.map((m) => <button key={m.label} type="button" disabled={busy} onClick={() => say(m.say)}><span className="mi"><Icon name={m.icon || 'help'} /></span>{m.label}</button>)}</div>
              : <p className="sysline">등록된 빠른 메뉴가 없어요. 궁금한 점을 아래에 입력해 주세요.</p>}
          </div>
        )}
        <div className="quick">
          <button type="button" className="qbtn brand" disabled={busy} onClick={() => say('상담사 연결해 주세요')}><Icon name="headset" size={16} />상담사 채팅</button>
          <button type="button" className="qbtn" disabled={busy} onClick={() => void restart()}><Icon name="home" size={16} />처음으로</button>
        </div>
        <form className="inputbar" onSubmit={(e) => { e.preventDefault(); const el = inputRef.current; if (!el || !el.value.trim() || busy) return; const v = el.value; el.value = ''; say(v); el.focus(); }}>
          <button type="button" className="menubtn" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? '메뉴 닫기' : '메뉴 보기'} aria-expanded={menuOpen} aria-controls="quick-menu"><Icon name="menu" size={22} /><span>메뉴</span></button>
          <input ref={inputRef} placeholder={skin.placeholder} aria-label="메시지" autoComplete="off" enterKeyHint="send" maxLength={500} />
          <button type="submit" className="send" aria-label="보내기" disabled={busy}><Icon name="send" size={22} /></button>
        </form>
      </div>
    </Shell>
  );
}

function Shell({ title, style, onRestart, children }: { title: string; style?: React.CSSProperties; onRestart?: () => void; children: React.ReactNode }) {
  return (
    <div className="page" style={style}>
      <div className="phone">
        <header className="band"><span className="word">{title}</span>{onRestart && <button type="button" onClick={onRestart} aria-label="처음부터 다시" title="처음부터 다시"><Icon name="refresh" size={18} /></button>}</header>
        <main className="sheet">{children}</main>
      </div>
    </div>
  );
}

function FormCard({ m, waiting, draft, setDraft, edited, markEdited, busy, send }: { m: FormMessage; waiting: boolean; draft: Draft; setDraft: (d: Draft) => void; edited: Record<string, boolean>; markEdited: (key: string) => void; busy: boolean; send: (input: Input) => Promise<void> }) {
  if (m.done || !waiting) return <div className="card done"><b>{m.title}</b><span><Icon name="check" size={16} />{m.abandoned ? '다른 문의로 넘어가 닫았어요' : m.done ? '입력을 마쳤어요' : '닫힌 입력이에요'}</span></div>;
  const values = draft.values;
  const set = (key: string, v: string) => { markEdited(key); setDraft({ ...draft, values: { ...values, [key]: v } }); };
  return (
    <div className="card form">
      <b className="ct">{m.title}</b>
      {m.desc && <p className="cd">{m.desc}</p>}
      {m.fields.filter((f) => visible(f, values)).map((f) => {
        const v = values[f.key] || '', vs = m.verify[f.key] || { sent: false, ok: false };
        return (
          <div key={f.key} className="field">
            <span className="lab">{f.label}{f.required && <i>필수</i>}</span>
            {f.type === 'radio' && <div className="opts" role="radiogroup" aria-label={f.label}>{(f.options || []).map((o) => <button key={o} type="button" role="radio" aria-checked={v === o} className={v === o ? 'on' : ''} onClick={() => set(f.key, o)}>{o}</button>)}</div>}
            {f.type === 'select' && <select value={v} onChange={(e) => set(f.key, e.target.value)} aria-label={f.label}><option value="">골라 주세요</option>{(f.options || []).map((o) => <option key={o}>{o}</option>)}</select>}
            {f.type === 'phone_verify' && (
              <>
                <div className="inline"><input inputMode="numeric" placeholder="01012345678" value={v} readOnly={vs.ok} onChange={(e) => set(f.key, e.target.value)} aria-label={f.label} />{!vs.ok && <button type="button" className="obtn" disabled={busy} onClick={() => void send({ type: 'send_code', field: f.key, phone: v })}>{vs.sent ? '다시 받기' : '인증번호 받기'}</button>}</div>
                {/* 문자를 실제로 보내지 못하는 동안은 서버가 만든 인증번호를 그대로 보여 준다 — 보여 주지 않으면 인증을 마칠 길이 없다 */}
                {!vs.ok && vs.sent && vs.testCode && <p className="fnote" role="note">시험 환경이라 문자를 보내지 않아요. 인증번호 <b>{vs.testCode}</b> · 3분 안에 넣어 주세요.</p>}
                {vs.ok ? <p className="fok"><Icon name="check" size={15} />인증을 마쳤어요</p> : vs.sent && (
                  <div className="inline"><input inputMode="numeric" maxLength={6} placeholder="인증번호 6자리" value={draft.codes[f.key] || ''} onChange={(e) => setDraft({ ...draft, codes: { ...draft.codes, [f.key]: e.target.value } })} aria-label="인증번호" /><button type="button" className="obtn" disabled={busy} onClick={() => void send({ type: 'check_code', field: f.key, code: draft.codes[f.key] || '' }).then(() => setDraft({ ...draft, codes: { ...draft.codes, [f.key]: '' } }))}>확인</button></div>
                )}
              </>
            )}
            {!['radio', 'select', 'phone_verify'].includes(f.type) && <input value={v} onChange={(e) => set(f.key, e.target.value)} inputMode={f.type === 'bizno' || f.type === 'number' ? 'numeric' : undefined} placeholder={FIELD_HINTS[f.type]} aria-label={f.label} />}
            {m.errors[f.key] && !edited[f.key] && <p className="ferr" role="alert"><Icon name="alert" size={15} />{m.errors[f.key]}</p>}
          </div>
        );
      })}
      <div className="fbtns"><button type="button" className="obtn" disabled={busy} onClick={() => void send({ type: 'form_exit' })}>나가기</button><button type="button" className="pbtn" disabled={busy} onClick={() => void send({ type: 'form', values })}>확인</button></div>
    </div>
  );
}

function ListCard({ m, busy, send }: { m: ListMessage; busy: boolean; send: (input: Input) => Promise<void> }) {
  return (
    <div className="card list">
      <b className="ct">{m.title} <small>{m.items.length}건</small></b>
      {m.items.map((it, j) => (
        <button key={j} type="button" className={m.chosen === j ? 'on' : ''} aria-pressed={m.chosen === j} disabled={m.done || busy} onClick={() => void send({ type: 'pick', index: j })}>
          <span><b>{m.columns.slice(0, 2).map((c) => it[c.key]).join(' · ') || '(항목)'}</b>{m.columns.length > 2 && <small>{m.columns.slice(2).map((c) => `${c.label} ${it[c.key]}`).join(' · ')}</small>}</span>
          {m.chosen === j ? <Icon name="check" /> : <Icon name="chevron" />}
        </button>
      ))}
    </div>
  );
}
