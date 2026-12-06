// 입력 폼의 「API 로 불러오는 보기」 판정(components/form/remote.ts) — 언제 부르고, 받은 결과를 어떻게 그리고, 어떤 값을 지우는가.
// 관리자 화면에 같은 사본이 있다. 보기를 실제로 부르는 것은 실행 서비스다.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FormFieldView } from '@/components/form/FormView';
import { BUSY, createQueue, descendantsOf, missingInput, remoteShow, remoteSig, remoteValues, staleRemoteValues, type RemoteView } from '@/components/form/remote';
import { sendInput } from '@/lib/api';

const region: FormFieldView = { key: 'region', label: '지역', type: 'select', remote: true, remoteInputs: [] };
const branch: FormFieldView = { key: 'branch', label: '쓸 지점', type: 'select', parent: 'region', remote: true, remoteInputs: ['region'], emptyText: '이 지역에는 지점이 없어요.' };
const room: FormFieldView = { key: 'room', label: '방', type: 'radio', parent: 'branch', choices: [{ value: 'A', label: 'A', parent: 'GN' }] };
const fields = [region, branch, room];
const msg = (remote: Record<string, RemoteView>) => ({ fields, remote });

test('쓰는 항목이 비었으면 부르지 않고 「먼저 …」 — 상위 항목이면 「골라 주세요」, 아니면 「입력해 주세요」', () => {
  assert.deepEqual(remoteShow(branch, msg({}), {}), { kind: 'wait', text: '먼저 「지역」을 골라 주세요.' });
  const byName: FormFieldView = { ...branch, parent: undefined, remoteInputs: ['name'] };
  assert.deepEqual(remoteShow(byName, { fields: [...fields, { key: 'name', label: '이름', type: 'text' }] }, { name: ' ' }), { kind: 'wait', text: '먼저 「이름」을 입력해 주세요.' });
  assert.equal(missingInput(region, {}), undefined);
});

test('받은 결과가 없거나 지금 값과 다른 값의 것이면 불러오는 중, 보내지 못한 입력값이면 오류와 다시 시도', () => {
  assert.deepEqual(remoteShow(region, msg({}), {}), { kind: 'loading' });
  const old = msg({ branch: { state: 'ok', choices: [{ value: 'GN', label: '강남점' }], for: { region: 'SEOUL' } } });
  assert.deepEqual(remoteShow(branch, old, { region: 'GYEONGGI' }), { kind: 'loading' });
  assert.deepEqual(remoteShow(branch, old, { region: 'SEOUL' }), { kind: 'ok', choices: [{ value: 'GN', label: '강남점' }] });
  const sig = remoteSig(branch, { region: 'GYEONGGI' });
  assert.equal(remoteShow(branch, old, { region: 'GYEONGGI' }, sig).kind, 'error');
});

test('요청 한도(429)로 못 보낸 입력값은 「잠시 뒤」 문구와 다시 시도 — 일반 오류 문구와 다르다', () => {
  const old = msg({});
  const sig = remoteSig(branch, { region: 'SEOUL' });
  const busy = remoteShow(branch, old, { region: 'SEOUL' }, BUSY + sig);
  assert.equal(busy.kind, 'error');
  assert.ok(busy.kind === 'error' && busy.retry && busy.text.includes('조금 뒤에'));
  const plain = remoteShow(branch, old, { region: 'SEOUL' }, sig);
  assert.ok(plain.kind === 'error' && busy.kind === 'error' && plain.text !== busy.text);
  // 다른 입력값의 429 표시는 지금 값에 쓰지 않는다
  assert.deepEqual(remoteShow(branch, old, { region: 'GYEONGGI' }, BUSY + sig), { kind: 'loading' });
});

test('서버 상태대로 그린다 — 0건은 항목의 0건 문구, 오류는 서버 문구, 한도를 넘었으면 다시 시도 없음', () => {
  const v = { region: 'JEJU' };
  assert.deepEqual(remoteShow(branch, msg({ branch: { state: 'empty', for: v } }), v), { kind: 'empty', text: '이 지역에는 지점이 없어요.' });
  assert.deepEqual(remoteShow(region, msg({ region: { state: 'empty', for: {} } }), {}), { kind: 'empty', text: '고를 수 있는 항목이 없어요.' });
  assert.deepEqual(remoteShow(branch, msg({ branch: { state: 'error', text: '목록을 불러오지 못했어요. 다시 시도해 주세요.', for: v } }), v), { kind: 'error', text: '목록을 불러오지 못했어요. 다시 시도해 주세요.', retry: true });
  assert.equal((remoteShow(branch, msg({ branch: { state: 'error', text: '지금은…', for: v, retry: false } }), v) as { retry: boolean }).retry, false);
  assert.deepEqual(remoteShow(branch, msg({ branch: { state: 'wait', text: '먼저 「지역」을 골라 주세요.', for: v } }), v), { kind: 'wait', text: '먼저 「지역」을 골라 주세요.' });
});

test('새 목록에 없는 값 · 0건 항목의 값은 지운다 — 낡은 결과로는 지우지 않는다', () => {
  const ok = msg({ branch: { state: 'ok', choices: [{ value: 'PG', label: '판교점' }], for: { region: 'GYEONGGI' } } });
  assert.deepEqual(staleRemoteValues(fields, ok, { region: 'GYEONGGI', branch: 'GN' }), ['branch']);
  assert.deepEqual(staleRemoteValues(fields, ok, { region: 'GYEONGGI', branch: 'PG' }), []);
  assert.deepEqual(staleRemoteValues(fields, ok, { region: 'SEOUL', branch: 'GN' }), []);
  assert.deepEqual(staleRemoteValues(fields, msg({ region: { state: 'empty', for: {} } }), { region: 'SEOUL' }), ['region']);
  assert.deepEqual(descendantsOf(fields, 'region'), ['branch', 'room']);
});

test('조회에는 그 항목이 쓰는 이 폼 항목 값만 넘기고, 같은 입력값이면 열쇠가 같다', () => {
  assert.deepEqual(remoteValues(branch, { region: 'SEOUL', branch: 'GN', secret: 'x' }), { region: 'SEOUL' });
  assert.equal(remoteSig(branch, { region: 'SEOUL', branch: 'GN' }), remoteSig(branch, { region: 'SEOUL' }));
  assert.notEqual(remoteSig(branch, { region: 'SEOUL' }), remoteSig(branch, { region: 'JEJU' }));
});

test('입력 줄은 한 번에 하나씩 — 앞의 일이 끝나야 다음 일을 보내고, 앞이 실패해도 다음은 보낸다', async () => {
  const q = createQueue();
  const log: string[] = [];
  let release!: () => void;
  const first = q.run(() => new Promise<void>((ok) => { log.push('1 시작'); release = () => { log.push('1 끝'); ok(); }; }));
  const second = q.run(async () => { log.push('2 시작'); throw new Error('실패'); });
  const third = q.run(async () => { log.push('3 시작'); return 3; });
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(log, ['1 시작']);
  release();
  await first;
  await assert.rejects(second);
  assert.equal(await third, 3);
  assert.deepEqual(log, ['1 시작', '1 끝', '2 시작', '3 시작']);
});

test('보기 조회는 form_options 로 항목과 값만 보낸다', async () => {
  const realFetch = globalThis.fetch;
  let body = '';
  globalThis.fetch = (async (_: string, init?: RequestInit) => { body = String(init?.body); return new Response('{"messages":[],"wait":null,"ended":false}', { status: 200 }); }) as typeof fetch;
  try {
    await sendInput('s1', { type: 'form_options', field: 'branch', values: { region: 'SEOUL' } });
    assert.deepEqual(JSON.parse(body), { type: 'form_options', field: 'branch', values: { region: 'SEOUL' } });
  } finally { globalThis.fetch = realFetch; }
});

test('API 날짜: YYYY-MM-DD 만 겹침 없이 차례대로, 처음 달은 고른 값 → 오늘 이후 첫 날 → 첫 날', async () => {
  const { apiDates, dateBounds } = await import('@/components/form/remote');
  const dates = apiDates([{ value: '2026-12-20', label: '' }, { value: '2026-11-30', label: '' }, { value: '2026-12-20', label: '' }, { value: '12/25', label: '' }, { value: '2027-01-04', label: '' }]);
  assert.deepEqual(dates, ['2026-11-30', '2026-12-20', '2027-01-04']);
  assert.deepEqual(dateBounds(dates, '2026-12-05'), { start: '2026-12', min: '2026-11', max: '2027-01' }, '오늘 이후 첫 날의 달');
  assert.equal(dateBounds(dates, '2026-12-05', '2027-01-04')!.start, '2027-01', '고른 값이 목록에 있으면 그 달');
  assert.equal(dateBounds(dates, '2026-12-05', '2026-12-25')!.start, '2026-12', '목록 밖 값은 보지 않는다');
  assert.equal(dateBounds(dates, '2027-02-01')!.start, '2026-11', '오늘 이후 날짜가 없으면 첫 날');
  assert.equal(dateBounds([], '2026-12-05'), null);
});

test('API 날짜: 상위 값이 바뀌어 새 목록에 없는 날짜면 고른 값을 지운다(미리 채운 값도)', () => {
  const day: FormFieldView = { key: 'day', label: '날짜', type: 'date', parent: 'branch', remote: true, remoteInputs: ['branch'] };
  const m = { fields: [day], remote: { day: { state: 'ok' as const, choices: [{ value: '2026-12-08', label: '2026-12-08' }], for: { branch: 'GN' } } } };
  assert.deepEqual(staleRemoteValues([day], m, { branch: 'GN', day: '2026-12-09' }), ['day']);
  assert.deepEqual(staleRemoteValues([day], m, { branch: 'GN', day: '2026-12-08' }), []);
  assert.deepEqual(staleRemoteValues([day], m, { branch: 'SS', day: '2026-12-08' }), [], '새 목록을 받기 전에는 지우지 않는다');
});

test('주소 찾기: 검색어는 앞뒤 공백을 덜고 2자 미만이면 보내지 않으며 60자까지', async () => {
  const { addressQuery, ADDRESS_TEXT } = await import('@/components/form/remote');
  assert.deepEqual(addressQuery(' 가 '), { ok: false, text: ADDRESS_TEXT.short });
  assert.deepEqual(addressQuery(' 판교로 '), { ok: true, query: '판교로' });
  const long = addressQuery('가'.repeat(80));
  assert.ok(long.ok && long.query.length === 60);
});

test('주소 찾기: 보내는 입력 모양', async () => {
  const sent: string[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (_u: string | URL | Request, init?: RequestInit) => { sent.push(String(init?.body)); return new Response(JSON.stringify({ messages: [] }), { headers: { 'content-type': 'application/json' } }); }) as typeof fetch;
  try { await sendInput('s1', { type: 'form_address', field: 'addr', query: '판교로' }); } finally { globalThis.fetch = real; }
  assert.deepEqual(JSON.parse(sent[0]), { type: 'form_address', field: 'addr', query: '판교로' });
});

test('입력값이 없는 API 는 서버가 「기다림」(for {})을 주면 불러오기로 본다', () => {
  const wait: RemoteView = { state: 'wait', for: {} };
  assert.deepEqual(remoteShow(region, msg({ region: wait }), {}), { kind: 'loading' });
  // 한 번 불렀는데도 그대로면(같은 값으로 실패 표시) 오류와 [다시 시도]
  assert.equal(remoteShow(region, msg({ region: wait }), {}, remoteSig(region, {})).kind, 'error');
});
