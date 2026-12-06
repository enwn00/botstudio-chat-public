// 고친 칸 표시 — 단계 [다음]도 폼 내기처럼 서버가 다시 검사하므로, 고친 칸의 새 오류가 보이도록 비운다.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { editedAfter } from '@/lib/edited';

test('고친 칸 표시 — 폼 내기 · 단계 [다음]이면 비우고, 인증이면 그 항목만, 그 밖은 그대로', () => {
  const prev = { contact: true, name: true };
  assert.deepEqual(editedAfter({ type: 'form_step', step: 1, values: { contact: '123' } }, prev), {}, '단계 [다음] 뒤 연락처 오류가 다시 보여야 한다');
  assert.deepEqual(editedAfter({ type: 'form', values: {} }, prev), {});
  assert.deepEqual(editedAfter({ type: 'check_code', field: 'contact', code: '1' }, prev), { contact: false, name: true });
  assert.equal(editedAfter({ type: 'text', text: '안녕' }, prev), prev);
});

test('목록 줄을 고르면 전부 다시 보이고, 본인인증은 그 항목만', () => {
  assert.deepEqual(editedAfter({ type: 'form_pick', field: 'room', index: 0, values: {} }, { a: true }), {});
  assert.deepEqual(editedAfter({ type: 'idv_status', field: 'me', closed: true }, { a: true, me: true }), { a: true, me: false });
});
