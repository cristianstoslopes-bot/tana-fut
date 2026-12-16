'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { DAILY_GAMES } from '@/lib/games';
import { dailyResult, displayName, levelName, levelOf, useMounted, useProfile } from '@/lib/profile';
import { todayKey } from '@/lib/text';
import GameCard from './GameCard';

function useNextDay() {
  const [left, setLeft] = useState('');
  useEffect(() => {
    const tick = () => {
      const n = new Date();
      const t = new Date(n);
      t.setHours(24, 0, 0, 0);
      const s = Math.max(0, Math.floor((+t - +n) / 1000));
      setLeft(`${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return left;
}

export function Scoreboard() {
  const p = useProfile();
  const mounted = useMounted();
  const left = useNextDay();
  const wins = p.history.filter((h) => h.won).length;
  const lv = levelOf(p.xp);
  const today = todayKey();
  const doneToday = DAILY_GAMES.filter((g) => p.daily[today]?.[g.slug]).length;
  return (
    <div className="card grid grid-cols-2 gap-px overflow-hidden bg-line p-0 sm:grid-cols-4" aria-label="Seu placar">
      {[
        { l: mounted ? displayName(p) : 'Visitante', v: mounted ? `Nv ${lv.level}` : 'Nv 1', s: mounted ? levelName(lv.level) : '' },
        { l: 'Vitórias / partidas', v: mounted ? `${wins}/${p.history.length}` : '0/0', s: mounted ? `${p.xp} XP` : '' },
        { l: 'Desafios de hoje', v: mounted ? `${doneToday}/${DAILY_GAMES.length}` : `0/${DAILY_GAMES.length}`, s: mounted && p.streak.days ? `Sequência de ${p.streak.days} dia(s)` : 'Comece sua sequência' },
        { l: 'Novo desafio em', v: left || '--:--:--', s: 'meia-noite (horário local)' },
      ].map((x) => (
        <div key={x.l} className="bg-panel p-4">
          <div className="truncate text-xs font-bold uppercase tracking-wide text-mute">{x.l}</div>
          <div className="h-display text-4xl text-neon">{x.v}</div>
          <div className="truncate text-xs text-dim">{x.s}</div>
        </div>
      ))}
    </div>
  );
}

export function DailyGrid({ limit }: { limit?: number }) {
  const p = useProfile();
  const mounted = useMounted();
  const list = limit ? DAILY_GAMES.slice(0, limit) : DAILY_GAMES;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      {list.map((g) => {
        const r = mounted ? dailyResult(p, g.slug) : undefined;
        return <GameCard key={g.slug} g={g} done={r?.score} href={`/jogos/${g.slug}?diario=1`} />;
      })}
    </div>
  );
}

export function ContinueLink() {
  const p = useProfile();
  const mounted = useMounted();
  if (!mounted || !p.history.length) return null;
  return <Link href="/perfil" className="text-sm font-semibold text-neon underline">Ver meu histórico ({p.history.length} partidas)</Link>;
}
