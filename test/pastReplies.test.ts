// 버려진 제안 단추 — replies 가 빠진 말에 앞서 받은 단추를 회색(지난 단추)으로 남긴다.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { View } from '@/lib/api';
import { keepPastReplies } from '@/lib/pastReplies';

const view = (replies?: string[]): View => ({ messages: [{ index: 0, type: 'bot', text: '무엇을 도와드릴까요?', ...(replies ? { replies } : {}) }], wait: null, ended: false } as unknown as View);

test('제안을 버려 replies 가 빠지면 앞 단추를 지난 단추로 남긴다', () => {
  const next = keepPastReplies(view(['예약', '환불']), view());
  assert.deepEqual(next.messages[0], { index: 0, type: 'bot', text: '무엇을 도와드릴까요?', replies: ['예약', '환불'], pastReplies: true });
  // 다음 화면에서도 계속 남는다
  assert.equal((keepPastReplies(next, view()).messages[0] as { pastReplies?: boolean }).pastReplies, true);
});

test('앞 화면이 없거나 지금 단추가 있으면 그대로 둔다', () => {
  const v = view(['예약']);
  const n = view();
  assert.equal(keepPastReplies(undefined, n), n);
  assert.equal(keepPastReplies(view(['환불']), v), v);
});
