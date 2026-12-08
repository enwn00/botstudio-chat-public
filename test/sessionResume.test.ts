// 대화 이어 보기(CH-1) — 열 때 고르는 차례(CHT-24), 이 브라우저 기록(CHT-38), 다시 인증 응답 다루기(CHT-37).
// 저장소는 메모리로 바꿔 끼우고, 대화 API 는 가짜로 둔다(화면 · 서버 없이).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ApiError, type ReauthNeeded, type Resumed, type View } from '@/lib/api';
import { keepStarted, loadBrowser, saveBrowser, touchBrowser } from '@/lib/browser';
import { hasCustomerTalk, openOnce, openSession, type OpenDeps } from '@/lib/open';
import { REAUTH_TEXT, reauthOutcome } from '@/lib/reauth';
import { loadResume, saveResume } from '@/lib/resume';

const mem = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const NOW = Date.parse('2026-12-08T12:00:00Z');
const LATER = '2026-12-08T14:00:00.000Z';
const TOKEN = 'b'.repeat(43);
const view = (id: string, extra: Partial<View> = {}): View & { sessionId: string; release: number } => ({ sessionId: id, release: 1, messages: [{ index: 0, type: 'bot', text: id }], wait: null, ended: false, ...extra });

/** 부른 API 를 모으는 가짜 */
function deps(over: Partial<OpenDeps> & { tab?: ReturnType<typeof mem>; local?: ReturnType<typeof mem> } = {}) {
  const calls: string[] = [];
  const d: Partial<OpenDeps> = {
    startCode: '', now: NOW,
    resumeSession: async (id) => { calls.push('tab:' + id); return view(id); },
    resumeBrowser: async (id, t) => { calls.push(`browser:${id}:${t.length}`); return { ...view(id), resumeToken: 'n'.repeat(43), browserUntil: LATER }; },
    startSession: async () => { calls.push('start'); return { ...view('new'), resumeToken: 'r'.repeat(43) }; },
    ...over,
  };
  return { d, calls };
}

test('① 탭 토큰이 있으면 그 대화 — 브라우저 기록이 있어도 안내 줄 없음', async () => {
  const tab = mem(), local = mem();
  saveResume('b1', { sessionId: 's1', resumeToken: 't'.repeat(43) }, tab);
  saveBrowser('b1', { sessionId: 's1', browserToken: TOKEN, browserUntil: LATER }, local);
  const { d, calls } = deps({ tab, local });
  const o = await openSession('b1', d);
  assert.deepEqual(calls, ['tab:s1']);
  assert.equal(o.kind, 'view');
  if (o.kind === 'view') { assert.equal(o.resumed, false); assert.equal(o.lost, false); assert.equal(o.browser, true, '이 대화가 기록의 대화면 떠날 때 끊을 대상'); }
});

test('② 탭 토큰이 없고 기록이 살아 있으면 브라우저 토큰으로 — 새 탭 토큰을 이 탭에 두고 안내 줄', async () => {
  const tab = mem(), local = mem();
  saveBrowser('b1', { sessionId: 's1', browserToken: TOKEN, browserUntil: LATER }, local);
  const { d, calls } = deps({ tab, local, resumeBrowser: async (id) => { calls.push('browser:' + id); return { ...view(id, { messages: [{ index: 0, type: 'user', text: '주차 되나요?' }, { index: 1, type: 'bot', text: '네' }] }), resumeToken: 'n'.repeat(43), browserUntil: '2026-12-08T15:00:00.000Z' }; } });
  const o = await openSession('b1', d);
  assert.deepEqual(calls, ['browser:s1']);
  assert.ok(o.kind === 'view' && o.resumed && !o.lost && o.browser);
  assert.deepEqual(loadResume('b1', tab), { sessionId: 's1', resumeToken: 'n'.repeat(43) }, '그 뒤 새로 고침은 탭 토큰 길');
  assert.equal(loadBrowser('b1', NOW, local)?.browserUntil, '2026-12-08T15:00:00.000Z', '시각만 바뀐다');
});

test('②가 아닌 때 — ?start= 가 있으면 · 기록 시각이 지났으면 · 기록이 없으면 새 대화', async () => {
  for (const [name, until, startCode] of [['start', LATER, 'promo'], ['지남', '2026-12-08T11:59:59.000Z', ''], ['없음', '', '']] as const) {
    const tab = mem(), local = mem();
    if (until) saveBrowser('b1', { sessionId: 's1', browserToken: TOKEN, browserUntil: until }, local);
    const { d, calls } = deps({ tab, local, startCode });
    const o = await openSession('b1', d);
    assert.deepEqual(calls, ['start'], name);
    assert.ok(o.kind === 'view' && !o.resumed && !o.lost, name);
  }
});

test('② 404 면 기록을 지우고 조용히 새 대화, 연결 오류는 한 번 더 해 보고 안내', async () => {
  const local = mem();
  saveBrowser('b1', { sessionId: 's1', browserToken: TOKEN, browserUntil: LATER }, local);
  const a = deps({ tab: mem(), local, resumeBrowser: async () => { a.calls.push('browser'); throw new ApiError(404, '대화를 찾을 수 없어요. 새로 시작해 주세요.'); } });
  const o = await openSession('b1', a.d);
  assert.deepEqual(a.calls, ['browser', 'start']);
  assert.ok(o.kind === 'view' && !o.lost && !o.resumed, '조용히');
  assert.equal(local.m.size, 0, '탭마다 새 대화 봇의 새 대화라 기록 없음');

  const local2 = mem();
  saveBrowser('b1', { sessionId: 's1', browserToken: TOKEN, browserUntil: LATER }, local2);
  const b = deps({ tab: mem(), local: local2, resumeBrowser: async () => { b.calls.push('browser'); throw new ApiError(0, '끊김'); } });
  const o2 = await openSession('b1', b.d);
  assert.deepEqual(b.calls, ['browser', 'browser', 'start']);
  assert.ok(o2.kind === 'view' && o2.lost);
});

test('② 인증한 대화면 다시 인증 — 지난 말은 받지 않는다', async () => {
  const local = mem();
  saveBrowser('b1', { sessionId: 's1', browserToken: TOKEN, browserUntil: LATER }, local);
  const need: ReauthNeeded = { sessionId: 's1', reauth: { kind: 'phone', hint: '010-****-5678' } };
  const { d } = deps({ tab: mem(), local, resumeBrowser: async () => need });
  assert.deepEqual(await openSession('b1', d), { kind: 'reauth', sessionId: 's1', browserToken: TOKEN, need: need.reauth });
});

test('기록에는 셋만 — 키 · 모양, 브라우저 봇 시작 · 탭 봇 시작 · 끝난 대화 · 다른 대화', () => {
  const local = mem();
  keepStarted('b1', { sessionId: 's1', browserToken: TOKEN, browserUntil: LATER, ...{ messages: [{ text: '고객 말' }], resumeToken: 'x' } } as never, local);
  assert.deepEqual([...local.m.keys()], ['botstudio-chat-browser:b1']);
  assert.deepEqual(Object.keys(JSON.parse(local.m.get('botstudio-chat-browser:b1')!)).sort(), ['browserToken', 'browserUntil', 'sessionId']);
  assert.equal(touchBrowser('b1', 'other', undefined, local), false, '다른 탭이 바꾼 기록은 그대로');
  assert.ok(local.m.has('botstudio-chat-browser:b1'));
  assert.equal(touchBrowser('b1', 's1', '2026-12-08T16:00:00.000Z', local), true);
  assert.equal(loadBrowser('b1', NOW, local)?.browserToken, TOKEN, '토큰은 그대로');
  assert.equal(touchBrowser('b1', 's1', undefined, local), false, '끝난 대화 · 봇이 탭으로 바뀜');
  assert.equal(local.m.size, 0);
  keepStarted('b1', { sessionId: 's1', browserToken: TOKEN, browserUntil: LATER }, local);
  keepStarted('b1', { sessionId: 's2' }, local);
  assert.equal(local.m.size, 0, '탭마다 새 대화 봇이 새로 열면 지운다');
});

test('저장소를 못 쓰면 지금처럼(새 대화)', async () => {
  const broken = { getItem: () => { throw new Error('막힘'); }, setItem: () => { throw new Error('막힘'); }, removeItem: () => { throw new Error('막힘'); } };
  assert.equal(loadBrowser('b1', NOW, broken), null);
  assert.doesNotThrow(() => saveBrowser('b1', { sessionId: 's', browserToken: TOKEN, browserUntil: LATER }, broken));
  assert.equal(touchBrowser('b1', 's', LATER, broken), false);
  const { d, calls } = deps({ tab: mem(), local: broken as never });
  const o = await openSession('b1', d);
  assert.deepEqual(calls, ['start']);
  assert.equal(o.kind, 'view');
});

test('다시 인증 응답 — 통과 · 진행 · 틀림 · 다 틀림 · 못 엶', () => {
  const ok: Resumed = { ...view('s1'), resumeToken: 'n'.repeat(43) };
  assert.deepEqual(reauthOutcome(ok), { done: { ok: true, view: ok } });
  assert.deepEqual(reauthOutcome({ sessionId: 's1', reauth: { kind: 'phone', sent: true, until: LATER, testCode: '123456', left: 3 } }).step?.testCode, '123456');
  assert.deepEqual(reauthOutcome(new ApiError(422, '인증번호가 맞지 않아요. 2번 더 시도할 수 있어요.', 2)), { error: '인증번호가 맞지 않아요. 2번 더 시도할 수 있어요.', left: 2 });
  assert.deepEqual(reauthOutcome(new ApiError(410, '인증하지 못해 이어 볼 수 없어요.', 0)), { done: { ok: false, failed: true } });
  assert.deepEqual(reauthOutcome(new ApiError(404, '대화를 찾을 수 없어요.')), { done: { ok: false, failed: false } });
  assert.equal(REAUTH_TEXT.failed, '인증하지 못해 새 대화를 열었어요.');
});

test('고객 말이 하나도 없는 대화를 이어 받으면 안내 줄을 내지 않는다(QA 흠 2)', async () => {
  const tab = mem(), local = mem();
  saveBrowser('b1', { sessionId: 's1', browserToken: TOKEN, browserUntil: LATER }, local);
  const { d } = deps({ tab, local });
  const o = await openSession('b1', d);
  assert.ok(o.kind === 'view' && !o.resumed && !o.lost && o.browser, '이어 받기는 했지만 안내 줄은 없다');
  assert.deepEqual(loadResume('b1', tab), { sessionId: 's1', resumeToken: 'n'.repeat(43) }, '탭 토큰은 그대로 받는다');
  assert.equal(hasCustomerTalk(view('s1')), false);
  assert.equal(hasCustomerTalk(view('s1', { messages: [{ index: 0, type: 'user', text: '안녕' }] })), true);
});

test('다시 인증 카드 — 인증번호를 받은 뒤 · 틀린 뒤 인증번호 칸으로 초점(QA 흠 3)', () => {
  const src = readFileSync(new URL('../src/components/ReauthCard.tsx', import.meta.url), 'utf8');
  assert.match(src, /useEffect\(\(\) => \{ if \(focusCode\) codeRef\.current\?\.focus\(\); \}, \[focusCode\]\)/, '칸을 그린 다음에 옮긴다');
  assert.match(src, /input\.type === 'send'\) \{ setCode\(''\); setFocusCode/);
  assert.match(src, /input\.type === 'check'\) \{ setCode\(''\); setFocusCode/);
  assert.doesNotMatch(src, /setTimeout\(\(\) => codeRef/, '그리기 전에 옮기려던 옛 방식은 없다');
  assert.match(src, /ref=\{codeRef\}/);
});

test('열기가 겹치면 시작 요청은 한 번 — 화면이 쓰는 대화와 저장소의 대화가 같다(QA 흠 5)', async () => {
  const tab = mem(), local = mem();
  let n = 0;
  const gates: (() => void)[] = [];
  // 응답이 늦게 오는 시작 요청 — 부를 때마다 다른 대화 id
  const startSession: OpenDeps['startSession'] = () => new Promise((ok) => {
    const id = 'new' + ++n;
    gates.push(() => ok({ ...view(id), resumeToken: 'r'.repeat(43), browserToken: TOKEN, browserUntil: LATER }));
  });
  const d = { tab, local, startCode: '', now: NOW, startSession };
  // 개발 모드처럼 두 번 겹쳐 연다
  const a = openOnce('b1', d), b = openOnce('b1', d);
  assert.equal(a, b, '같은 요청을 함께 쓴다');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(n, 1, '시작 요청은 한 번');
  gates.forEach((g) => g());
  const [x, y] = await Promise.all([a, b]);
  assert.ok(x.kind === 'view' && y.kind === 'view' && x.view.sessionId === 'new1' && y.view.sessionId === 'new1');
  assert.equal(loadResume('b1', tab)?.sessionId, 'new1');
  assert.equal(loadBrowser('b1', NOW, local)?.sessionId, 'new1');

  // 끝난 뒤의 열기는 새로 보낸다(탭 토큰이 있으니 이어 받기)
  const c = openOnce('b1', { ...d, resumeSession: async (id) => view(id) });
  assert.notEqual(c, a);
  assert.equal((await c).kind, 'view');
  // 실패해도 비워져 다음 열기는 다시 보낸다
  let fails = 0;
  const fail = { tab: mem(), local: mem(), startCode: '', now: NOW, startSession: async () => { fails++; throw new ApiError(0, '끊김'); } };
  await assert.rejects(openOnce('b9', fail));
  await assert.rejects(openOnce('b9', fail));
  assert.equal(fails, 2);
});
