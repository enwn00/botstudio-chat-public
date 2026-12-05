// 입력 폼 단계형 판정(components/form/steps.ts) — 어느 단계를 보일지. 넘길지 · 검사할지는 실행 서비스가 정한다.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nearestShown, shownSteps, stepIndex, stepOnMessage } from '@/components/form/steps';

const steps = [{ title: '공간', desc: '', keys: ['space', 'size'] }, { title: '회사', desc: '', keys: ['company', 'phone'] }, { title: '방문', desc: '', keys: ['branch'] }];
const at = stepIndex(steps, ['space', 'size', 'company', 'phone', 'branch', 'agree']);

test('항목 → 단계: 어느 단계에도 없는 항목은 마지막 단계', () => {
  assert.deepEqual(at, { space: 0, size: 0, company: 1, phone: 1, branch: 2, agree: 2 });
});

test('숨은 단계 건너뜀: 보이는 항목이 없는 단계는 빼고, 숨은 단계를 가리키면 다음(없으면 앞) 단계', () => {
  const shown = shownSteps(steps, at, ['space', 'size', 'branch']);
  assert.deepEqual(shown, [0, 2]);
  assert.equal(nearestShown(shown, 1), 2);
  assert.equal(nearestShown([0, 1], 2), 1);
  assert.equal(nearestShown([], 3), 0);
});

test('서버 답: 항목 오류가 있으면 가장 앞 오류 단계로', () => {
  assert.equal(stepOnMessage({ step: 2 }, { step: 2, errors: { phone: '틀림', branch: '빔' } }, 2, at), 1);
});

test('서버 답: 단계가 넘어가면 그 단계로, 폼 오류(단계 검증 실패)면 서버가 가리킨 단계로', () => {
  assert.equal(stepOnMessage({ step: 0 }, { step: 1, errors: {} }, 0, at), 1);
  assert.equal(stepOnMessage({ step: 1 }, { step: 1, errors: {}, formError: { kind: 'check', text: '없는 회사' } }, 0, at), 1);
});

test('서버 답: 단계가 그대로면 [이전]으로 돌아가 보던 단계를 지킨다(값 유지)', () => {
  assert.equal(stepOnMessage({ step: 2 }, { step: 2, errors: {} }, 0, at), 0);
});

test('서버 답: [이전]으로 돌아갔다 [다음]을 보냈으면 서버 단계가 그대로여도 그 단계로', () => {
  assert.equal(stepOnMessage({ step: 2 }, { step: 2, errors: {} }, 1, at, true), 2);
});
