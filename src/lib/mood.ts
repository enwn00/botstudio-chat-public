import type { ViewMessage } from './api';
import type { FaceMood } from '@/components/icons';

/** 봇 말 옆 얼굴 표정 — 답하지 못한 말(서버가 miss 표시)은 「못 찾음」, 문서 근거가 붙은 답은 「답함」, 그 밖(안내말 · 보기)은 기본 */
export function faceMood(m: Extract<ViewMessage, { type: 'bot' }>): FaceMood | undefined {
  if (m.miss) return 'miss';
  if (m.sources?.length || m.source) return 'ok';
  return undefined;
}
