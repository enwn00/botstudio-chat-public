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
