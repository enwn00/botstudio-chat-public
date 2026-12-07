'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { fetchBots, type BotCard } from '@/lib/api';

// 봇을 고르는 첫 화면. 실제 서비스에서는 봇 주소(/b1)로 바로 들어오므로 시연용이다.
// 고객 화면이라 웹 채팅으로 내놓은 봇만 보인다 — 사내 채널(MS Teams 등)에만 붙인 봇은 숨긴다.
const WEB = '웹 채팅';
export default function BotListPage() {
  const [bots, setBots] = useState<BotCard[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { fetchBots().then((all) => setBots(all.filter((b) => b.channels.includes(WEB)))).catch((e: unknown) => setError(e instanceof Error ? e.message : '불러오지 못했어요.')); }, []);
  return (
    <div className="page">
      <div className="phone">
        <header className="band"><span className="word">챗봇</span></header>
        <main className="sheet">
          {error ? <div className="state"><p>{error}</p></div> : !bots ? <div className="state"><span className="spinner" aria-label="불러오는 중" /></div> : (
            <div className="botlist">
              <h1>어느 챗봇과 대화할까요?</h1>
              <p className="sysline">시연용 목록이에요. 실제 서비스에서는 각 챗봇 주소로 바로 들어와요.</p>
              {bots.length === 0 && <p className="sysline">아직 공개된 챗봇이 없어요.</p>}
              {bots.map((b) => <Link key={b.id} href={`/${b.id}`}><b>{b.name}</b></Link>)}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
