// 보이는 조건 판정(lib/cond.ts) — 실행 서비스 · 관리자 화면과 같은 사본이다(check-shared-code.sh). 화면에서 보이는 항목과 서버가 받는 항목이 같아야 한다.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { visibleOf } from '@/lib/cond';

test('같다 · 같지 않다 말고도 조건 분기의 연산 전부를 서버와 같이 판정한다', () => {
  const f = (op: string, value: string) => ({ key: 'x', visible: { target: 'count', op, value } });
  assert.equal(visibleOf(f('gte', '3'), { count: '5' }), true);
  assert.equal(visibleOf(f('lt', '3'), { count: '5' }), false);
  assert.equal(visibleOf(f('contains', '법'), { count: '법인' }), true);
  assert.equal(visibleOf(f('empty', ''), {}), true);
  assert.equal(visibleOf(f('eq', '법인'), { count: '개인' }), false);
});

test('대화 변수를 보는 조건은 서버가 판정해 보낸 값(fixed)을 쓴다 — 화면은 대화 변수를 받지 않는다', () => {
  const f = { key: 'biz', visible: { target: 'member_kind', op: 'eq', value: '법인' } };
  assert.equal(visibleOf(f, {}, {}, { biz: true }), true);
  assert.equal(visibleOf(f, {}, {}, { biz: false }), false);
  assert.equal(visibleOf(f, {}), false, '서버 값이 없으면 빈 값으로 판정');
});
