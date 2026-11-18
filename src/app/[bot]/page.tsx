'use client';

import { useParams } from 'next/navigation';
import ChatApp from '@/components/ChatApp';

// 주소가 곧 봇이다: /b1 → 봇 b1 의 채팅창. 홈페이지에는 이 주소를 붙인다(iframe · 새 창).
export default function BotChatPage() {
  const { bot } = useParams<{ bot: string }>();
  return <ChatApp key={bot} botId={bot} />;
}
