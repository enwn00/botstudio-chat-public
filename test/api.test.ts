// 대화 API 를 부르는 곳의 테스트 — 챗봇 페이지에는 시나리오도 엔진도 없고, 실행 서비스가 준 메시지를 그리기만 한다.
// 그래서 여기서 보는 것은 「어디로 무엇을 보내는가」와 「실패했을 때 고객에게 보일 문장」이다. 화면 동작(E2E)은 보지 않는다.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { ApiError, fetchBot, sendInput, startSession } from '@/lib/api';

interface Sent { url: string; method?: string; headers: Record<string, string>; body?: string }
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

/** 보낸 요청을 모으고 정해 둔 응답을 돌려준다 */
function fakeFetch(respond: () => Response | Promise<Response>): Sent[] {
  const sent: Sent[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    sent.push({ url: String(input), method: init?.method, headers: { ...(init?.headers as Record<string, string>) }, body: init?.body ? String(init.body) : undefined });
    return respond();
  }) as typeof fetch;
  return sent;
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('대화는 챗봇 페이지와 같은 주소의 /runtime/v1 로만 부른다 — 실행 서비스의 주소를 화면이 알지 못한다', async () => {
  const sent = fakeFetch(() => json({ sessionId: 's1', release: 3, messages: [], wait: null, ended: false }, 201));

  const started = await startSession('b1');

  assert.equal(started.sessionId, 's1');
  assert.equal(sent[0].url, '/runtime/v1/bots/b1/sessions');
  assert.equal(sent[0].method, 'POST');
  assert.equal(sent[0].headers['Content-Type'], 'application/json');
});

test('챗봇 주소의 ?start= 는 시작 코드로 함께 보내고, 없으면 빈 몸으로 연다', async () => {
  const sent = fakeFetch(() => json({ sessionId: 's1', release: 3, messages: [], wait: null, ended: false }, 201));
  const g = globalThis as { window?: unknown };
  g.window = { location: { search: '?start=event_dec' } };
  try {
    await startSession('b1');
  } finally { delete g.window; }
  await startSession('b1');

  assert.deepEqual(JSON.parse(sent[0].body!), { startCode: 'event_dec' });
  assert.deepEqual(JSON.parse(sent[1].body!), {});
});

test('입력은 종류와 값만 보낸다', async () => {
  const sent = fakeFetch(() => json({ messages: [], wait: null, ended: false }));

  await sendInput('abc', { type: 'text', text: '주차 되나요?' });
  await sendInput('abc', { type: 'pick', index: 1 });

  assert.equal(sent[0].url, '/runtime/v1/sessions/abc/input');
  assert.deepEqual(JSON.parse(sent[0].body!), { type: 'text', text: '주차 되나요?' });
  assert.deepEqual(JSON.parse(sent[1].body!), { type: 'pick', index: 1 });
});

test('주소에 넣는 값은 인코딩한다', async () => {
  const sent = fakeFetch(() => json({ id: 'a/b', name: '봇', release: 1, skin: {}, intro: {} }));

  await fetchBot('a/b?x');

  assert.equal(sent[0].url, '/runtime/v1/bots/a%2Fb%3Fx');
  assert.equal(sent[0].body, undefined, 'GET 에는 본문을 싣지 않는다');
});

test('서버가 거절하면 서버의 문장과 상태 코드를 그대로 전한다', async () => {
  fakeFetch(() => json({ message: '대화를 찾을 수 없어요. 새로 시작해 주세요.' }, 404));

  await assert.rejects(sendInput('gone', { type: 'text', text: '안녕' }), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 404);
    assert.equal(error.message, '대화를 찾을 수 없어요. 새로 시작해 주세요.');
    return true;
  });
});

test('서버가 문장 없이 실패하면 상태 코드를 붙인 안내를 보인다', async () => {
  fakeFetch(() => new Response('<html>502</html>', { status: 502 }));

  await assert.rejects(startSession('b1'), (error: unknown) => error instanceof ApiError && error.status === 502 && error.message === '잠시 연결이 원활하지 않아요. (502)');
});

test('연결이 끊기면 기술 오류 대신 사람이 읽을 문장을 보인다', async () => {
  globalThis.fetch = (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch;

  await assert.rejects(startSession('b1'), (error: unknown) => error instanceof ApiError && error.status === 0 && error.message === '잠시 연결이 원활하지 않아요. 조금 뒤에 다시 시도해 주세요.');
});

test('챗봇 주소의 #ct= 는 고객 식별 토큰으로 보내고, 읽자마자 주소에서 지운 뒤 [새 대화]에도 같은 토큰을 쓴다(시연 요청 14)', async () => {
  const sent = fakeFetch(() => json({ sessionId: 's1', release: 3, messages: [], wait: null, ended: false }, 201));
  const g = globalThis as { window?: unknown };
  const replaced: string[] = [];
  g.window = { location: { search: '?start=event_dec', hash: '#ct=abc.def&x=1', pathname: '/b1' }, history: { state: null, replaceState: (_s: unknown, _t: string, url: string) => replaced.push(url) } };
  try {
    await startSession('b1');
    await startSession('b1');
  } finally { delete g.window; }
  assert.deepEqual(JSON.parse(sent[0].body!), { startCode: 'event_dec', customerToken: 'abc.def' });
  assert.deepEqual(replaced, ['/b1?start=event_dec#x=1'], '토큰은 주소에서 한 번 지운다');
  assert.equal(JSON.parse(sent[1].body!).customerToken, 'abc.def');
});

test('이어 보기 — 브라우저 토큰 · 고객 식별 토큰은 헤더로, 끊기는 탭 토큰으로 DELETE, 틀림의 남은 횟수', async () => {
  const { resumeBrowser, reauthSession, dropBrowser } = await import('@/lib/api');
  let sent = fakeFetch(() => new Response(JSON.stringify({ sessionId: 's', reauth: { kind: 'idv' } }), { status: 200 }));
  await resumeBrowser('s 1', 'b'.repeat(43), 'ct-1');
  assert.equal(sent[0].url, '/runtime/v1/sessions/s%201');
  assert.equal(sent[0].headers['X-Browser-Token'], 'b'.repeat(43));
  assert.equal(sent[0].headers['X-Customer-Token'], 'ct-1');
  assert.equal(sent[0].headers['X-Resume-Token'], undefined);
  sent = fakeFetch(() => new Response(JSON.stringify({ message: '인증번호가 맞지 않아요. 2번 더 시도할 수 있어요.', left: 2 }), { status: 422 }));
  await assert.rejects(reauthSession('s', 'b'.repeat(43), { type: 'check', code: '000000' }, ''), (e: unknown) => e instanceof ApiError && e.status === 422 && e.left === 2);
  assert.equal(sent[0].url, '/runtime/v1/sessions/s/reauth');
  assert.equal(sent[0].body, '{"type":"check","code":"000000"}');
  assert.equal(sent[0].headers['X-Customer-Token'], undefined, '#ct 가 없으면 싣지 않는다');
  sent = fakeFetch(() => new Response(null, { status: 204 }));
  await dropBrowser('s', 't'.repeat(43));
  assert.equal(sent[0].method, 'DELETE');
  assert.equal(sent[0].url, '/runtime/v1/sessions/s/browser');
  assert.equal(sent[0].headers['X-Resume-Token'], 't'.repeat(43));
});
