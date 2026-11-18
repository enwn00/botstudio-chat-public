// 서버의 챗봇 전용 API(/api/chat/v1). 공개된 것만 내려온다 — 초안 그래프와 학습 전 예시 문장은 이 화면에 오지 않는다.
import { normalizeGraph } from './graph';
import type { Bot, Entity, FlowKind, Graph, Intent, Nlu } from './types';

export interface Skin {
  preset: string; brand: string; headerBg: string; headerFg: string; sheetBg: string;
  botBg: string; botFg: string; meBg: string; meFg: string;
  radius: number; fontSize: 'sm' | 'md' | 'lg'; avatar: string; title: string; showTime: boolean; placeholder: string;
}
export interface IntroMenu { label: string; say: string; icon?: string }
export interface Intro { use: boolean; greeting: string; highlight: string; sub: string; menus: IntroMenu[] }
export interface ChatBot { bot: Bot; skin: Skin; intro: Intro }
export interface BotCard { id: string; name: string; desc: string; channels: string[] }

interface ApiChatBot {
  id: string; name: string; channels: string[]; skin: Skin; intro: Intro; intents: Intent[]; entities: Entity[]; nlu: Nlu;
  flows: { id: string; name: string; kind: FlowKind; ver: number; graph: Graph }[];
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch('/api/chat/v1' + path, { headers: { Accept: 'application/json' }, cache: 'no-store' });
  if (res.status === 404) throw new Error('이 주소의 챗봇을 찾을 수 없어요.');
  if (!res.ok) throw new Error(`잠시 연결이 원활하지 않아요. (${res.status})`);
  return (await res.json()).data as T;
}

export const fetchBots = () => get<BotCard[]>('/bots');

/** 공개된 봇을 받아, 대화 엔진이 쓰는 모양(Bot)으로 바꾼다. 여기서는 운영 그래프가 곧 그래프다. */
export async function fetchChatBot(id: string): Promise<ChatBot> {
  const b = await get<ApiChatBot>('/bots/' + encodeURIComponent(id));
  const bot: Bot = {
    id: b.id, name: b.name, desc: '', channels: b.channels, created: null, intents: b.intents, entities: b.entities, nlu: b.nlu, contexts: [], history: [], evals: [], evalRun: null,
    flows: b.flows.map((f) => { const graph = normalizeGraph(f.graph); return { id: f.id, name: f.name, kind: f.kind, active: true, graph, saved: graph, savedName: f.name, live: { ver: f.ver, graph, at: '' }, updated: '', dirty: false }; }),
  };
  return { bot, skin: b.skin, intro: b.intro };
}
