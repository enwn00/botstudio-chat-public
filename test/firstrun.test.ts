// 첫 화면 안내(lib/firstrun.ts) — 시작 메뉴에서 둘러볼 예를 고르는 규칙과 답 기다림 문구.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickTryItems, waitingText } from '@/lib/firstrun';

const menu = (label: string, say: string) => ({ label, say });

test('시작 메뉴에서 대화 흐름 하나 · 문서 질문 하나를 고르고, 상담사 연결은 고르지 않는다', () => {
  const got = pickTryItems([
    menu('상담사 연결', '상담사 연결해 주세요'),
    menu('회의실 예약', '회의실 예약하고 싶어요'),
    menu('이용 안내', '주차 되나요?'),
    menu('회의실 요금', '회의실 요금이 얼마예요?'),
  ]);
  assert.equal(got.flow?.label, '회의실 예약');
  assert.equal(got.question?.label, '이용 안내');
});

test('맞는 메뉴가 없으면 비워 둔다(그 줄은 글로만 안내)', () => {
  assert.deepEqual(pickTryItems([]), { flow: undefined, question: undefined });
  const onlyQuestions = pickTryItems([menu('요금', '얼마예요？'), menu('빈 말', '  ')]);
  assert.equal(onlyQuestions.flow, undefined);
  assert.equal(onlyQuestions.question?.label, '요금');
});

test('답을 오래 기다리면 문구가 바뀌고 지난 초를 보여 준다', () => {
  assert.deepEqual(waitingText(0), { text: '답을 찾고 있어요…' });
  assert.equal(waitingText(3).detail, undefined);
  assert.equal(waitingText(4).detail, '4초');
  assert.notEqual(waitingText(4).text, waitingText(0).text);
  assert.notEqual(waitingText(12).text, waitingText(5).text);
  assert.equal(waitingText(12).detail, '12초');
});
