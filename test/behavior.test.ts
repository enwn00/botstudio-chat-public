// v3 동작 되돌림 대조(docs/팀/v3_동작되돌림_2026-12-07.md 4~11번) — 채팅창(ChatApp.tsx)이 v3 전(52cf67f)과 같은 것을 보이는지.
// 화면을 그리려면 서버가 있어야 해서, 그리는 코드에 그 단추 · 줄이 있는지 / 없는지로 대조한다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const src = readFileSync(new URL('../src/components/ChatApp.tsx', import.meta.url), 'utf8');

test('4. 입력창 위 「상담사 연결」 「처음으로」 글자 단추 — 조건 없이 늘 그린다', () => {
  const quick = /<div className="quick">([\s\S]*?)<\/div>/.exec(src)?.[1] ?? '';
  assert.match(quick, /상담사 연결<\/button>/);
  assert.match(quick, /처음으로<\/button>/);
  const before = src.slice(Math.max(0, src.indexOf('<div className="quick">') - 40), src.indexOf('<div className="quick">'));
  assert.doesNotMatch(before, /&&\s*\(?\s*$/, '첫 화면 여부로 감추지 않는다');
  assert.match(src, /onRestart && <button[^>]*aria-label="처음으로"/, '머리글 처음으로 단추도 늘');
});

test('5. 메뉴 단추에 「메뉴」 글자', () => assert.match(src, /className="menubtn"[\s\S]*?<span>메뉴<\/span><\/button>/));

test('6. 스킨 색 칸 · 둥글기 · 말풍선 규칙을 쓴다', () => {
  assert.match(src, /skinVars\(skin\)/);
  assert.match(src, /'row bot' \+ \(bubbled \? ' bubbled' : ''\)/);
});

test('7. 입력창 안내 글은 저장한 글 그대로', () => {
  assert.match(src, /useFitHint\(inputRef, info\?\.skin\.placeholder \?\? ''\)/);
  assert.doesNotMatch(src, /에게 물어보세요/);
});

test('8 · 9 · 10. 「대화하고 있어요」 줄 · 예시 문장 단추 · 맨 아래 AI 안내 줄이 없다', () => {
  assert.doesNotMatch(src, /대화하고 있어요/);
  assert.doesNotMatch(src, /className="example"/);
  assert.doesNotMatch(src, /틀릴 수 있어요/);
});

test('11. 봇 말풍선마다 이름, AI 배지 없음', () => {
  assert.match(src, /<div className="b-id"><BotFace size=\{28\} mood=\{faceMood\(m\)\} \/><b>\{botName\}<\/b><\/div>/);
  assert.doesNotMatch(src, /className="ai"/);
  assert.doesNotMatch(src, /botTurns/);
});
