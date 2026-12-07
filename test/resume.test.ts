// 새로 고친 뒤 이어 받기 정보 — 봇마다 sessionStorage 에 두고, 모양이 틀리거나 저장소가 막히면 없는 것으로 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadResume, saveResume } from '@/lib/resume';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

test('봇마다 저장 · 읽기 · 지우기', () => {
  const s = mem();
  saveResume('b1', { sessionId: 's1', resumeToken: 't'.repeat(43) }, s);
  assert.deepEqual(loadResume('b1', s), { sessionId: 's1', resumeToken: 't'.repeat(43) });
  assert.equal(loadResume('b2', s), null);
  saveResume('b1', null, s);
  assert.equal(loadResume('b1', s), null);
});

test('모양이 틀리거나 저장소가 막히면 없는 것으로 본다', () => {
  const s = mem();
  s.setItem('botstudio-chat-resume:b1', '{"sessionId":"s1"}');
  assert.equal(loadResume('b1', s), null);
  s.setItem('botstudio-chat-resume:b1', '{깨진');
  assert.equal(loadResume('b1', s), null);
  const broken = { getItem: () => { throw new Error('막힘'); }, setItem: () => { throw new Error('막힘'); }, removeItem: () => { throw new Error('막힘'); } };
  assert.equal(loadResume('b1', broken), null);
  assert.doesNotThrow(() => saveResume('b1', { sessionId: 's', resumeToken: 't' }, broken));
});
