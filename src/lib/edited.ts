// 고친 칸 표시 — 고객이 오류가 난 칸을 고치기 시작하면 그 오류를 숨긴다(edited). 서버에 다시 보내 새 오류를 받으면 다시 보여야 한다.
import type { Input } from './api';

/**
 * 보낸 입력에 따라 고친 칸 표시를 정리한다 — 폼을 냈거나 단계 [다음]을 눌렀으면 전부 비우고(서버가 다시 검사함),
 * 인증 번호를 보내거나 확인했으면 그 항목만. 그 밖의 입력은 그대로
 */
export function editedAfter(input: Input, prev: Record<string, boolean>): Record<string, boolean> {
  if (input.type === 'form' || input.type === 'form_step') return {};
  if (input.type === 'send_code' || input.type === 'check_code') return { ...prev, [input.field]: false };
  return prev;
}
