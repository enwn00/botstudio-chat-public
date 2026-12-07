// 봇 차례 나누기(lib/turns.ts)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { botTurns } from '@/lib/turns';

const t = (...types: string[]) => types.map((type) => ({ type }));

test('고객 말 · 안내 줄 다음의 첫 봇 메시지만 차례의 첫머리', () => {
  const r = botTurns(t('bot', 'bot', 'user', 'form', 'bot', 'notice', 'list'));
  assert.deepEqual([...r.starts], [0, 3, 6]);
  assert.equal(r.lastIsBot, true);
});

test('고객 말로 끝나면 다음 봇 말(기다림 포함)이 새 차례', () => {
  assert.equal(botTurns(t('bot', 'user')).lastIsBot, false);
  assert.equal(botTurns([]).lastIsBot, false);
});
