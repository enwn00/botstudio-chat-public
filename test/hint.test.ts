// 입력 칸 안내 문구 고르기 테스트 — 글자 폭은 한 글자 10px 로 친다.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitHint, SHORT_HINT } from '@/lib/hint';

const measure = (s: string) => s.length * 10;

test('칸에 들어가면 관리자 문구를 그대로 쓴다', () => {
  assert.equal(fitHint('궁금하신 내용을 입력해 주세요', 200, measure), '궁금하신 내용을 입력해 주세요');
});

test('칸보다 길면 짧은 문구로 바꾼다', () => {
  assert.equal(fitHint('궁금하신 내용을 입력해 주세요', 138, measure), SHORT_HINT);
});

test('폭을 아직 모르거나 문구가 비면 그대로 둔다', () => {
  assert.equal(fitHint('궁금하신 내용을 입력해 주세요', 0, measure), '궁금하신 내용을 입력해 주세요');
  assert.equal(fitHint('', 100, measure), '');
});
