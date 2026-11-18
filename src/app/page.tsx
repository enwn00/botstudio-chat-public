'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { fetchBots, type BotCard } from '@/lib/api';

// 봇을 고르는 첫 화면. 실제 서비스에서는 봇 주소(/b1)로 바로 들어오므로 개발·시연용이다.
export default function BotListPage() {
  const [bots, setBots] = useState<BotCard[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { fetchBots().then(setBots).catch((e: unknown) => setError(e instanceof Error ? e.message : '불러오지 못했어요.')); }, []);
  return (
    <div className="page">
      <div className="phone">
        <header className="band"><span className="word">챗봇</span></header>
        <main className="sheet">
          {error ? <div className="state"><p>{error}</p></div> : !bots ? <div className="state"><span className="spinner" aria-label="불러오는 중" /></div> : (
            <div className="botlist">
              <h1>어느 챗봇과 대화할까요?</h1>
              {bots.length === 0 && <p className="sysline">아직 공개된 챗봇이 없어요.</p>}
              {bots.map((b) => <Link key={b.id} href={`/${b.id}`}><b>{b.name}</b><span>{b.desc || b.channels.join(' · ')}</span></Link>)}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
