'use client';

// 다시 인증 카드(CHT-37) — 새 탭에서 이어 보려는 대화가 휴대폰 인증 · 본인인증을 한 대화일 때 지난 말 대신 보인다.
// 휴대폰: 처음 인증한 번호(가린 모양)로 인증번호를 받아 확인한다 — 고객이 번호를 치지 않는다. 본인인증: 흉내 창을 한 번 더.
// 입력 폼의 인증 칸(FormView)과 같은 모양 · 같은 문구를 쓴다. 카드 아래 [새 대화 시작]은 늘 누를 수 있다(다른 사람이면 이쪽).
import { useEffect, useRef, useState } from 'react';
import { ApiError, reauthSession, type ReauthInput, type ReauthNeeded, type ReauthStep, type Resumed } from '@/lib/api';
import { REAUTH_TEXT, reauthOutcome, type ReauthDone, type ReauthStepView } from '@/lib/reauth';

export { REAUTH_TEXT, type ReauthDone } from '@/lib/reauth';
type Step = ReauthStepView;
import { IDV_TEXT, idvTx, idvWindowUrl, isIdvSignal } from './form/listIdv';

export function ReauthCard({ sessionId, browserToken, need, onDone, onFresh, busyOutside }: {
  sessionId: string; browserToken: string; need: ReauthNeeded['reauth'];
  onDone: (d: ReauthDone) => void; onFresh: () => void; busyOutside: boolean;
}) {
  const [step, setStep] = useState<Step | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const headRef = useRef<HTMLHeadingElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  /** 인증번호 칸으로 초점을 옮길 차례 — 칸은 받은 뒤에야 그려지므로 그린 다음(effect)에 옮긴다 */
  const [focusCode, setFocusCode] = useState(0);
  useEffect(() => { if (focusCode) codeRef.current?.focus(); }, [focusCode]);
  const win = useRef<{ w: Window; url: string; signaled: boolean } | null>(null);
  const kind = need.kind;
  const hint = step?.hint ?? need.hint;

  // 카드가 뜨면 제목에 포커스 — 화면 읽기 · 키보드로 바로 이어 갈 수 있게
  useEffect(() => { headRef.current?.focus(); }, []);
  // 인증번호 남은 시간
  const until = step?.until ? Date.parse(step.until) : 0;
  useEffect(() => { if (!until) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [until]);
  const remain = until ? Math.max(0, Math.round((until - now) / 1000)) : 0;

  const run = async (input: ReauthInput) => {
    if (busy) return;
    setBusy(true); setError('');
    let res: Resumed | ReauthStep | ApiError;
    try { res = await reauthSession(sessionId, browserToken, input); }
    catch (e) { res = e instanceof ApiError ? e : new ApiError(0, '잠시 연결이 원활하지 않아요. 조금 뒤에 다시 시도해 주세요.'); }
    const o = reauthOutcome(res);
    setBusy(false);
    if (o.done) { win.current?.w.close(); win.current = null; onDone(o.done); return; }
    if (o.error) { setError(o.error); if (input.type === 'check') { setCode(''); setFocusCode((n) => n + 1); } return; }
    if (o.step) {
      setStep(o.step);
      // [인증번호 받기]는 보내는 동안 잠겨 초점을 잃는다 — 받은 뒤 인증번호 칸으로 옮긴다
      if (input.type === 'send') { setCode(''); setFocusCode((n) => n + 1); }
      // 서버가 창 주소를 주면 먼저 연 빈 창을 그리로 옮긴다
      const url = idvWindowUrl(o.step.url);
      if (o.step.state === 'open' && url && win.current && win.current.url !== url && !win.current.w.closed) { win.current.url = url; win.current.w.location.replace(url); }
      if (o.step.state !== 'open') { win.current?.w.close(); win.current = null; }
    }
  };

  // 본인인증 창의 신호 · 닫힘을 본다 — 열려 있는 동안만
  const tx = idvTx(step?.url);
  useEffect(() => {
    if (kind !== 'idv' || step?.state !== 'open' || !win.current) return;
    const w = win.current;
    const onMessage = (e: MessageEvent) => {
      if (w.signaled || !isIdvSignal(e, window.location.origin, w.w, tx)) return;
      w.signaled = true; void run({ type: 'idv_status' });
    };
    window.addEventListener('message', onMessage);
    const t = setInterval(() => { if (!w.w.closed || w.signaled) return; w.signaled = true; clearInterval(t); void run({ type: 'idv_status', closed: true }); }, 600);
    return () => { window.removeEventListener('message', onMessage); clearInterval(t); };
    // run 은 그릴 때마다 새로 만들어지지만 같은 일을 한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, step?.state, tx]);

  const startIdv = () => {
    // 누른 순간 빈 창을 먼저 연다(팝업 막힘 방지)
    const w = window.open('', 'botstudio-idv', 'popup,width=440,height=680');
    if (!w) { setError(IDV_TEXT.blocked); return; }
    win.current?.w.close();
    win.current = { w, url: '', signaled: false };
    void run({ type: 'idv' });
  };

  const idvState = step?.state;
  const idvNote = idvState === 'open' ? IDV_TEXT.open : idvState === 'cancel' ? IDV_TEXT.cancel : idvState === 'expired' ? IDV_TEXT.expired : '';
  const lock = busy || busyOutside;
  return (
    <div className="row form">
      <section className="fv fv-card reauth" aria-labelledby="reauth-title">
        <h2 id="reauth-title" className="fv-title" tabIndex={-1} ref={headRef}>{REAUTH_TEXT.title}</h2>
        <p className="fv-wait">{REAUTH_TEXT.body}</p>
        {kind === 'phone' ? (
          <>
            <div className="fv-inline">
              <input value={hint ?? '처음 인증한 번호'} readOnly aria-label="인증할 휴대폰 번호" />
              <button type="button" className="fv-btn" disabled={lock} onClick={() => void run({ type: 'send' })}>{step?.sent ? '다시 받기' : '인증번호 받기'}</button>
            </div>
            {step?.sent && step.testCode && <p className="fv-code" role="note">시험 환경이라 문자를 보내지 않아요. 인증번호 <b>{step.testCode}</b></p>}
            {step?.sent && (
              <form className="fv-inline" onSubmit={(e) => { e.preventDefault(); if (code.length === 6) void run({ type: 'check', code }); }}>
                <input ref={codeRef} inputMode="numeric" maxLength={6} placeholder="인증번호 6자리" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} aria-label="인증번호" autoComplete="one-time-code" />
                <button type="submit" className="fv-btn" disabled={lock || code.length < 6}>확인</button>
              </form>
            )}
            {step?.sent && remain > 0 && <p className="fv-wait" aria-live="off">남은 시간 {Math.floor(remain / 60)}:{String(remain % 60).padStart(2, '0')}</p>}
          </>
        ) : (
          <>
            <p className="fv-idv-band" role="note"><b>{IDV_TEXT.band}</b> 실제 본인인증이 아니에요. 가상 사람을 골라 확인해요.</p>
            <div className="fv-inline">
              <button type="button" className={'fv-btn' + (idvState ? '' : ' pri')} disabled={lock || idvState === 'open'} onClick={startIdv}>{idvState === 'cancel' || idvState === 'expired' ? '다시 시도' : '본인인증 하기'}</button>
            </div>
            {idvNote && <p className={idvState === 'open' ? 'fv-wait' : 'fv-err'} role="status">{idvNote}</p>}
          </>
        )}
        {error && <p className="fv-err" role="alert">{error}</p>}
        <button type="button" className="fv-btn" disabled={busyOutside} onClick={onFresh}>{REAUTH_TEXT.fresh}</button>
      </section>
    </div>
  );
}
