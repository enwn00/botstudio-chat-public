// 입력 폼 초안 합치기 — 서버가 바꾼 칸 중 고객이 손대지 않은 칸만 서버 값으로
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeServer, type Draft } from '@/lib/draft';

const draft: Draft = { key: 'k', base: { industry: 'beauty' }, values: { industry: 'beauty', budget: '100' }, codes: {} };

test('서버가 바꾼 칸은 고객이 손대지 않았으면 서버 값으로, 고객이 친 칸은 그대로', () => {
  assert.deepEqual(mergeServer(draft, { industry: 'food' }).values, { industry: 'food', budget: '100' });
  assert.deepEqual(mergeServer({ ...draft, values: { industry: 'fashion' } }, { industry: 'food' }).values, { industry: 'fashion' });
  assert.deepEqual(mergeServer(draft, { industry: 'beauty', budget: '300' }).values, { industry: 'beauty', budget: '100' }, '고객이 친 예산은 그대로');
  assert.deepEqual(mergeServer({ ...draft, values: {} }, { phone: '' , budget: '월 1,000만 원' }).values, { budget: '월 1,000만 원' });
  assert.equal(mergeServer(draft, { industry: 'beauty' }), draft, '바뀐 것이 없으면 그대로');
});

/* QA 4-FM 흠 2 — 단계 검증이 고친 값을 [이전]으로 돌아가도 칸에 보인다 */
import { applyAdjusted } from '@/lib/draft';

test('단계 검증이 고친 칸은 고객이 친 값 대신 고친 값, 기준도 바꿔 한 번만', () => {
  const typed = { key: 'k', values: { company: '(주)가람', name: '홍길동' }, codes: {}, base: { company: '', name: '' } };
  const server = { company: '주식회사 가람', name: '홍길동' };
  const got = applyAdjusted(typed, server, ['company']);
  assert.equal(got.values.company, '주식회사 가람');
  assert.equal(got.base.company, '주식회사 가람');
  assert.equal(got.values.name, '홍길동', '고치지 않은 칸은 그대로');
  // 그 뒤 고객이 다시 고치면 그 값이 남는다(같은 메시지로 다시 불러도 덮지 않음)
  const retyped = { ...got, values: { ...got.values, company: '(주)가람2' } };
  assert.equal(applyAdjusted(retyped, server, ['company']), retyped);
  assert.equal(applyAdjusted(typed, server, undefined), typed, '고친 칸이 없으면 같은 초안');
});

/* E-4b — 채팅 입력으로 말할 때 함께 실을 폼 값: [확인]과 같이 보이는 칸 · 친 값만, 주소는 상세 · 우편번호까지 */
import { formValuesOut } from '@/lib/draft';

test('말로 보내기에 실을 폼 값 — 숨은 칸은 빼고, 주소는 딸린 값까지', () => {
  const m = { fields: [
    { key: 'kind', type: 'radio' },
    { key: 'biz_no', type: 'text', visible: { target: 'kind', op: 'eq', value: '법인' } },
    { key: 'addr', type: 'address' },
    { key: 'memo', type: 'text' },
  ] };
  const got = formValuesOut(m, { kind: '개인', biz_no: '123', addr: '서울', addr_detail: '101호', addr_zip: '04524' });
  assert.deepEqual(got, { kind: '개인', addr: '서울', addr_detail: '101호', addr_zip: '04524' });
  assert.deepEqual(formValuesOut(m, { kind: '법인', biz_no: '123' }), { kind: '법인', biz_no: '123' });
});

import { looksMasked } from '@/lib/draft';

// F-4b — 말로 보내기가 거절되면 폼이 다시 붙고, 서버는 열린 폼 값도 가려서 돌려준다
test('거절 → 다시 연 폼 → 친 원문 유지(가린 값 · 가린 고친 값으로 덮지 않음) → 동의 후 원문으로 다시 내기', () => {
  const typed: Draft = { key: 'f', values: { name: '홍길동', phone: '01012341111', agree: '' }, codes: {}, base: { name: '', phone: '', agree: '' } };
  const server = { name: '홍**', phone: '010-****-1111', agree: '' };
  let d = mergeServer(typed, server);
  d = applyAdjusted(d, server, ['phone']);
  assert.deepEqual(d.values, typed.values);
  d = { ...d, values: { ...d.values, agree: '예' } };
  const fields = [{ key: 'name', type: 'text' }, { key: 'phone', type: 'text' }, { key: 'agree', type: 'consent' }];
  assert.deepEqual(formValuesOut({ fields }, d.values), { name: '홍길동', phone: '01012341111', agree: '예' });
  assert.deepEqual(['홍**', '010-****-1111', '홍길동', ''].map(looksMasked), [true, true, false, false]);
});
