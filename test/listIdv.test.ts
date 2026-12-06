// 입력 폼 목록 항목 · 흉내 본인인증 판정(계약 4-6) — API 목록을 선택지 API 판정으로 · 창 주소 · 신호 확인 · 문구.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { IDV_TEXT, asRemoteField, idvText, idvTx, idvWindowUrl, isIdvSignal, listChosen, listRemotes } from '@/components/form/listIdv';
import { remoteShow } from '@/components/form/remote';
import type { FormFieldView } from '@/components/form/FormView';

const base = { layout: 'vertical' as const, cols: 2, fold: 5, scope: 'lf3_room', css: '', cards: [['작은 방'], ['큰 방']], names: ['작은 방', '큰 방'], chosen: null };
const apiList: FormFieldView = { key: 'room', label: '방', type: 'list', list: { tap: 'select', remote: true, remoteInputs: ['date'] } };
const fields: FormFieldView[] = [{ key: 'date', label: '날짜', type: 'date' }, apiList];

test('API 목록은 선택지 API 와 같은 판정 — 입력이 비면 먼저, 낡으면 불러오는 중, 지금 값이면 그 상태', () => {
  const f = asRemoteField(apiList);
  assert.equal(f.remote, true);
  assert.deepEqual(f.remoteInputs, ['date']);
  const m = { fields, lists: { room: { ...base, state: 'ok' as const, for: { date: '2026-12-07' } } } };
  const rm = { fields, remote: listRemotes(m) };
  assert.deepEqual(remoteShow(f, rm, {}), { kind: 'wait', text: '먼저 「날짜」을 입력해 주세요.' });
  assert.deepEqual(remoteShow(f, rm, { date: '2026-12-08' }), { kind: 'loading' });
  assert.equal(remoteShow(f, rm, { date: '2026-12-07' }).kind, 'ok');
  assert.equal(asRemoteField({ ...apiList, list: { tap: 'select' } }).remote, undefined, '직접 입력 · 변수 목록은 부르지 않는다');
});

test('고른 줄 · 한도에 걸린 API 목록', () => {
  assert.equal(listChosen({ lists: { room: { ...base, state: 'ok', chosen: 0 } } }, 'room'), true);
  assert.equal(listChosen({ lists: { room: { ...base, state: 'ok' } } }, 'room'), false);
  assert.equal(listRemotes({ fields, lists: { room: { ...base, state: 'error', retry: false, for: {} } } }).room.retry, false);
});

test('본인인증 창 주소 · 거래 id — 실행 서비스의 흉내 경로만 프록시 뒤로', () => {
  assert.equal(idvTx('/v1/idv/mock/Ab_c-9?t=xyz'), 'Ab_c-9');
  assert.equal(idvWindowUrl('/v1/idv/mock/Ab_c-9?t=xyz'), '/runtime/v1/idv/mock/Ab_c-9?t=xyz');
  assert.equal(idvWindowUrl('https://evil.test/v1/idv/mock/a'), null);
  assert.equal(idvWindowUrl('/v1/idv/mock//evil.test'), null);
  assert.equal(idvWindowUrl(undefined), null);
});

test('창 신호는 같은 origin · 그 창 · 신호 종류 · 지금 거래일 때만', () => {
  const win = {}, ok = { origin: 'http://localhost:3300', source: win, data: { type: 'botstudio-idv', tx: 'T1' } };
  assert.equal(isIdvSignal(ok, 'http://localhost:3300', win, 'T1'), true);
  assert.equal(isIdvSignal({ ...ok, origin: 'http://evil.test' }, 'http://localhost:3300', win, 'T1'), false);
  assert.equal(isIdvSignal({ ...ok, source: {} }, 'http://localhost:3300', win, 'T1'), false);
  assert.equal(isIdvSignal({ ...ok, data: { type: 'botstudio-idv', tx: 'T0' } }, 'http://localhost:3300', win, 'T1'), false);
  assert.equal(isIdvSignal({ ...ok, data: 'botstudio-idv' }, 'http://localhost:3300', win, 'T1'), false);
});

test('상태 문구 — 계약 표 그대로, 서버 문구가 있으면 그것', () => {
  assert.equal(idvText(undefined), IDV_TEXT.ready);
  assert.equal(idvText({ state: 'cancel' }), '창을 닫아 본인인증을 마치지 못했어요.');
  assert.equal(idvText({ state: 'fail' }), '본인인증에 실패했어요. 다시 시도해 주세요.');
  assert.equal(idvText({ state: 'expired', text: '서버 문구' }), '서버 문구');
  assert.equal(idvText({ state: 'open' }), '', '열린 동안의 안내는 [확인] 위에 한 번만');
  assert.equal(idvText({ state: 'done' }), '');
});

test('빈 틀 카드는 그리지 않는다 — 글자 · 그림 · 버튼이 하나라도 있으면 그린다', async () => {
  const { isBlank } = await import('@/components/rich/safe');
  assert.equal(isBlank([]), true);
  assert.equal(isBlank(['  ', { t: 'div', c: [{ t: 'span', c: [' '] }] }]), true);
  assert.equal(isBlank([{ t: 'div', c: ['큰 방'] }]), false);
  assert.equal(isBlank([{ t: 'img', a: { src: '/a.png' } }]), false);
});
