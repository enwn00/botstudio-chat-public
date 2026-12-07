// 첫 화면 안내(lib/firstrun.ts) — 시작 메뉴에서 둘러볼 예를 고르는 규칙과 답 기다림 문구.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GUIDE_DEFAULTS, firstScreen, guideLines, pickTryItems, waitingText } from '@/lib/firstrun';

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

const GUIDE_DEFAULTS_LINES = { title: GUIDE_DEFAULTS.title, flow: GUIDE_DEFAULTS.flow, ask: GUIDE_DEFAULTS.ask };

test('안내 카드 문구 — guide 가 없으면 지금까지의 문구, 있으면 적은 그대로 · 비운 줄은 숨김 · 끄거나 세 줄이 비면 카드 숨김', () => {
  assert.deepEqual(guideLines(undefined, '회의실 예약'), { ...GUIDE_DEFAULTS_LINES, resume: `「회의실 예약」 ${GUIDE_DEFAULTS.resume}` });
  assert.equal(guideLines(undefined)?.resume, GUIDE_DEFAULTS.resume, '흐름 예가 없으면 앞말을 붙이지 않는다');
  const custom = guideLines({ use: true, title: '이렇게 써 보세요', flow: '단계별로 물어보며 조회해 드려요.', ask: '', resume: ' 입력 중 질문도 돼요. ' }, '주문 조회');
  assert.deepEqual(custom, { title: '이렇게 써 보세요', flow: '단계별로 물어보며 조회해 드려요.', ask: '', resume: '입력 중 질문도 돼요.' }, '적은 문구에는 앞말을 붙이지 않는다');
  assert.equal(guideLines({ ...GUIDE_DEFAULTS, use: false }), null);
  assert.equal(guideLines({ use: true, title: '제목만', flow: '', ask: ' ', resume: '' }), null);
});

test('안내 카드 문구 — 서버가 채워 보낸 guide 도 셋째 줄이 기본 문구면 시나리오 메뉴 이름을 붙임', () => {
  assert.equal(guideLines({ ...GUIDE_DEFAULTS }, '예약')?.resume, `「예약」 ${GUIDE_DEFAULTS.resume}`);
  assert.equal(guideLines({ ...GUIDE_DEFAULTS, resume: '입력 중 질문도 돼요.' }, '예약')?.resume, '입력 중 질문도 돼요.');
  assert.equal(guideLines({ ...GUIDE_DEFAULTS })?.resume, GUIDE_DEFAULTS.resume);
});

test('인사 · 바로가기는 고객이 말한 뒤에도 남고, 둘러보기 안내만 감춘다', () => {
  const before = firstScreen(true, [{ type: 'bot' }]);
  assert.deepEqual(before, { intro: true, guide: true, talking: false });
  const after = firstScreen(true, [{ type: 'bot' }, { type: 'user' }, { type: 'bot' }, { type: 'user' }]);
  assert.equal(after.intro, true);
  assert.equal(after.guide, false);
  assert.equal(after.talking, true);
  assert.equal(firstScreen(false, [{ type: 'user' }]).intro, false);
});
