// 그리기 전에 한 번 더 거르는 규칙(components/rich/safe.ts) — 실행 서비스가 걸러 보낸 나무라도, 화면은 이 규칙 밖의 것을 그리지 않는다.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RICH_TAGS, classOf, mediaSrc, safeHref, youtubeId } from '@/components/rich/safe';

test('이미지는 실행 서비스가 서명한 대신 받기 주소만 그린다', () => {
  const ok = '/runtime/v1/media?u=aHR0cHM6Ly9pbWcuZXhhbXBsZS50ZXN0L2EucG5n&s=0123456789abcdef0123456789abcdef';
  assert.equal(mediaSrc(ok), ok);
  for (const bad of ['https://img.example.test/a.png', 'javascript:alert(1)', 'data:image/png;base64,AAAA', '/runtime/v1/media?u=x', ok + '&x=1', '//evil.test/x.png', undefined, '']) assert.equal(mediaSrc(bad), undefined, String(bad));
});

test('링크는 http(s) 절대 주소만, 새 창으로 여는 곳이 따로 붙인다', () => {
  assert.equal(safeHref('https://example.test/a?b=1#c'), 'https://example.test/a?b=1#c');
  for (const bad of ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,x', '/relative', 'https://e.test/"onmouseover=x', 'https://e.test/a b', 'https://e.test/' + 'a'.repeat(2100), undefined]) assert.equal(safeHref(bad), undefined, String(bad));
});

test('class 는 이름 꼴만, 태그는 정해 둔 것만, 유튜브는 영상 ID 꼴만', () => {
  assert.equal(classOf('it-card  on x"y <b> 9z'), 'it-card on');
  assert.equal(classOf(''), undefined);
  for (const tag of ['script', 'iframe', 'style', 'object', 'svg', 'form', 'input', 'button']) assert.equal(RICH_TAGS.has(tag), false, tag);
  assert.equal(youtubeId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(youtubeId('x" onload="1'), undefined);
});
