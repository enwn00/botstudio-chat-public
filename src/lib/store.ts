// 지금 대화하는 봇 하나만 들고 있는다. 대화 엔진(engine.ts)이 여기서 봇과 흐름을 찾는다.
import type { Bot } from './types';

let bot: Bot | null = null;

export function setBot(next: Bot) { bot = next; }
export const curBot = (): Bot => { if (!bot) throw new Error('봇을 아직 불러오지 않았습니다'); return bot; };
export const flowById = (id: string) => curBot().flows.find((f) => f.id === id);
