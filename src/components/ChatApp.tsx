'use client';

// 챗봇 페이지(고객 화면). 서버에서 공개된 봇을 받아 대화한다. 관리자 기능은 하나도 없다.
import { useEffect, useReducer, useRef, useState } from 'react';
import { fetchChatBot, type ChatBot } from '@/lib/api';
import { LIST_COLUMNS } from '@/lib/catalog';
import { checkCode, choose, exitForm, fieldVisible, formNodeOf, newSession, pickItem, sendCode, sessStart, submitForm, userText, type Msg, type Session } from '@/lib/engine';
import { setBot } from '@/lib/store';
import { BotFace, Icon } from './icons';

type Field = { key: string; label: string; type: string; required?: boolean; options?: string[]; visible?: { target: string; op: string; value: string } | null };

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (n: number) => String(n).padStart(2, '0');
const dateChip = (d: Date) => `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} (${DOW[d.getDay()]})`;
const clock = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
/** 인트로를 쓰는 봇은 인사 흐름을 돌리지 않고 빈 대화로 시작한다(인사는 인트로가 대신한다). */
function blank(s: Session) { Object.assign(s, { msgs: [], vars: { sys_channel: '웹 채팅', sys_today: new Date().toISOString().slice(0, 10) }, wait: null, at: null, trace: [], ended: false }); }

export default function ChatApp({ botId }: { botId: string }) {
  const [data, setData] = useState<ChatBot | null>(null);
  const [error, setError] = useState('');
  const [sess, setSess] = useState<Session | null>(null);
  const [started, setStarted] = useState(false);
  const [stamps, setStamps] = useState<string[]>([]);
  const [today] = useState(() => dateChip(new Date()));
  const [, bump] = useReducer((x: number) => x + 1, 0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    fetchChatBot(botId).then((d) => {
      if (!alive) return;
      setBot(d.bot);
      const s = newSession('phone', 'live', {});
      if (d.intro.use) blank(s); else sessStart(s, null);
      setData(d); setSess(s); setStarted(!d.intro.use); setStamps(s.msgs.map(() => clock()));
    }).catch((e: unknown) => { if (alive) setError(e instanceof Error ? e.message : '잠시 연결이 원활하지 않아요.'); });
    return () => { alive = false; };
  }, [botId]);

  const count = sess ? sess.msgs.length : 0;
  useEffect(() => { const el = scrollRef.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }); }, [count, started]);

  if (error) return <Shell title="챗봇"><div className="state"><Icon name="alert" size={28} /><p>{error}</p><button className="obtn" onClick={() => location.reload()}>다시 시도</button></div></Shell>;
  if (!data || !sess) return <Shell title="챗봇"><div className="state"><span className="spinner" aria-label="불러오는 중" /></div></Shell>;

  const { bot, skin, intro } = data;
  const act = (fn: (s: Session) => void) => { fn(sess); setStarted(true); setStamps((prev) => { const next = prev.slice(0, sess.msgs.length); while (next.length < sess.msgs.length) next.push(clock()); return next; }); bump(); };
  const say = (text: string) => act((s) => userText(s, text));
  const restart = () => { if (intro.use) blank(sess); else sessStart(sess, null); setStarted(!intro.use); setStamps(sess.msgs.map(() => clock())); bump(); };
  const noStart = !intro.use && !bot.flows.some((f) => f.kind === '시작');
  const lastWait = sess.wait ? sess.wait.m : -1;
  const vars = { '--brand': skin.brand, '--header-bg': skin.headerBg, '--header-fg': skin.headerFg, '--sheet-bg': skin.sheetBg, '--bot-bg': skin.botBg, '--bot-fg': skin.botFg, '--me-bg': skin.meBg, '--me-fg': skin.meFg, '--radius': skin.radius + 'px', '--fs': ({ sm: 14, md: 15, lg: 16.5 }[skin.fontSize] ?? 15) + 'px' } as React.CSSProperties;
  const greeting = intro.greeting.split('\n');

  return (
    <Shell title={skin.title || bot.name} style={vars} onRestart={restart}>
      <div className="scroll" ref={scrollRef}>
        <div className="datechip">{today}</div>
        {intro.use && (
          <section className="intro" aria-label="인사">
            <div className="hello">
              <div>
                <p className="big">{greeting.map((line, i) => <span key={i}>{line === intro.highlight ? <em>{line}</em> : line}<br /></span>)}</p>
                <p className="sub">{intro.sub.split('\n').map((line, i) => <span key={i}>{line}<br /></span>)}</p>
              </div>
              <BotFace size={84} />
            </div>
            {intro.menus.length > 0 && (
              <div className="menus">
                {intro.menus.map((m) => <button key={m.label} type="button" onClick={() => say(m.say)}><span className="mi"><Icon name={m.icon || 'help'} /></span>{m.label}</button>)}
              </div>
            )}
          </section>
        )}
        {noStart && <p className="sysline">아직 공개된 시작 인사가 없어요. 궁금한 내용을 입력해 주세요.</p>}
        {sess.msgs.map((m, i) => <MsgView key={i} s={sess} m={m} i={i} time={skin.showTime ? stamps[i] : ''} showReplies={i === lastWait && sess.wait?.type === 'choice'} act={act} />)}
        {sess.ended && <p className="sysline">대화를 마쳤어요. 더 궁금한 점이 있으면 아래에 입력해 주세요.</p>}
      </div>
      <div className="dock">
        <div className="quick">
          <button type="button" className="qbtn brand" onClick={() => say('상담사 연결해 주세요')}><Icon name="headset" size={16} />상담사 채팅</button>
          <button type="button" className="qbtn" onClick={restart}><Icon name="home" size={16} />처음으로</button>
        </div>
        <form className="inputbar" onSubmit={(e) => { e.preventDefault(); const el = inputRef.current; if (!el || !el.value.trim()) return; const v = el.value; el.value = ''; say(v); el.focus(); }}>
          <button type="button" className="menubtn" onClick={restart} aria-label="메뉴 보기"><Icon name="menu" size={22} /><span>메뉴</span></button>
          <input ref={inputRef} placeholder={skin.placeholder} aria-label="메시지" autoComplete="off" enterKeyHint="send" />
          <button type="submit" className="send" aria-label="보내기"><Icon name="send" size={22} /></button>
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

type Act = (fn: (s: Session) => void) => void;

function MsgView({ s, m, i, time, showReplies, act }: { s: Session; m: Msg; i: number; time: string; showReplies: boolean; act: Act }) {
  if (m.who === 'me') return <div className="row me">{time && <span className="time">{time}</span>}<div className="bubble">{m.text}</div></div>;
  if (m.who === 'sys') return <p className={'sysline ' + (m.tone || '')}>{m.text}</p>;
  if (m.who === 'form') return <FormCard s={s} m={m} i={i} act={act} />;
  if (m.who === 'list') return <ListCard s={s} m={m} i={i} act={act} />;
  return (
    <div className="row bot">
      <BotFace size={34} />
      <div className="bubble">{m.text}{m.src && <span className="src">근거 · {m.src.replace(/ · 유사도.*$/, '')}</span>}</div>
      {showReplies && m.replies && <div className="replies">{m.replies.map((r) => <button key={r} type="button" className="obtn" onClick={() => act((x) => choose(x, r))}>{r}</button>)}</div>}
    </div>
  );
}

function FormCard({ s, m, i, act }: { s: Session; m: Msg; i: number; act: Act }) {
  const n = formNodeOf(s, m);
  if (!n) return null;
  const c = n.cfg, values = m.values!, errors = m.errors!, verify = m.verify!;
  if (m.done) return <div className="card done"><b>{c.title}</b><span><Icon name="check" size={16} />{m.abandoned ? '다른 문의로 넘어가 닫았어요' : '입력을 마쳤어요'}</span></div>;
  const set = (key: string, v: string) => act(() => { values[key] = v; });
  const err = (key: string) => (errors[key] ? <p className="ferr" role="alert"><Icon name="alert" size={15} />{errors[key]}</p> : null);
  return (
    <div className="card form">
      <b className="ct">{c.title}</b>
      {c.desc && <p className="cd">{c.desc}</p>}
      {(c.fields as Field[]).filter((f) => fieldVisible(f, values, s)).map((f) => {
        const v = values[f.key] || '', vs = verify[f.key] || {};
        return (
          <div key={f.key} className="field">
            <span className="lab">{f.label}{f.required && <i>필수</i>}</span>
            {f.type === 'radio' && <div className="opts" role="radiogroup" aria-label={f.label}>{(f.options || []).map((o) => <button key={o} type="button" role="radio" aria-checked={v === o} className={v === o ? 'on' : ''} onClick={() => set(f.key, o)}>{o}</button>)}</div>}
            {f.type === 'select' && <select value={v} onChange={(e) => set(f.key, e.target.value)} aria-label={f.label}><option value="">골라 주세요</option>{(f.options || []).map((o) => <option key={o}>{o}</option>)}</select>}
            {f.type === 'phone_verify' && (
              <>
                <div className="inline"><input inputMode="numeric" placeholder="01012345678" value={v} readOnly={vs.ok} onChange={(e) => set(f.key, e.target.value)} aria-label={f.label} />{!vs.ok && <button type="button" className="obtn" onClick={() => act((x) => sendCode(x, i, f.key))}>{vs.sent ? '다시 받기' : '인증번호 받기'}</button>}</div>
                {vs.ok ? <p className="fok"><Icon name="check" size={15} />인증을 마쳤어요</p> : vs.sent && (
                  <div className="inline"><input inputMode="numeric" maxLength={6} placeholder="인증번호 6자리" value={vs.code || ''} onChange={(e) => act(() => { vs.code = e.target.value; })} aria-label="인증번호" /><button type="button" className="obtn" onClick={() => act((x) => checkCode(x, i, f.key))}>확인</button></div>
                )}
              </>
            )}
            {!['radio', 'select', 'phone_verify'].includes(f.type) && <input value={v} onChange={(e) => set(f.key, e.target.value)} inputMode={f.type === 'bizno' || f.type === 'number' ? 'numeric' : undefined} placeholder={f.type === 'bizno' ? '숫자 10자리' : undefined} aria-label={f.label} />}
            {err(f.key)}
          </div>
        );
      })}
      <div className="fbtns"><button type="button" className="obtn" onClick={() => act((x) => exitForm(x, i))}>나가기</button><button type="button" className="pbtn" onClick={() => act((x) => submitForm(x, i))}>확인</button></div>
    </div>
  );
}

function ListCard({ s, m, i, act }: { s: Session; m: Msg; i: number; act: Act }) {
  const n = formNodeOf(s, m);
  if (!n) return null;
  const cols = (LIST_COLUMNS[n.cfg.source] || []).filter(([k]) => (n.cfg.columns || []).includes(k)), items = m.items || [];
  return (
    <div className="card list">
      <b className="ct">{n.cfg.title} <small>{items.length}건</small></b>
      {items.map((it, j) => (
        <button key={it.no} type="button" className={m.chosen === j ? 'on' : ''} disabled={m.done} onClick={() => act((x) => pickItem(x, i, j))}>
          <span><b>{cols.slice(0, 2).map(([k]) => it[k]).join(' · ') || '(항목)'}</b>{cols.length > 2 && <small>{cols.slice(2).map(([k, l]) => `${l} ${it[k]}`).join(' · ')}</small>}</span>
          {m.chosen === j ? <Icon name="check" /> : <Icon name="chevron" />}
        </button>
      ))}
    </div>
  );
}
