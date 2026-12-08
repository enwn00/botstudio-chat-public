import assert from 'node:assert/strict';
import { test } from 'node:test';
import { faceMood } from '@/lib/mood';

const bot = (extra: object) => ({ index: 1, type: 'bot' as const, text: '말', ...extra });

test('봇 얼굴 표정 — 못 찾음은 miss, 근거가 붙은 답은 답함, 그 밖은 기본', () => {
  assert.equal(faceMood(bot({ miss: true })), 'miss');
  assert.equal(faceMood(bot({ source: '이용 안내 › 주차' })), 'ok');
  assert.equal(faceMood(bot({ sources: ['배달비 안내'] })), 'ok');
  assert.equal(faceMood(bot({ replies: ['네', '아니요'] })), undefined);
  assert.equal(faceMood(bot({ miss: true, source: '이용 안내' })), 'miss', 'miss 가 먼저');
});
