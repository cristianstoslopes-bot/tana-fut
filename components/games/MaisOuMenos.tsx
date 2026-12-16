'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { pick } from '@/lib/rng';
import { ageFrom } from '@/lib/text';
import type { Player } from '@/lib/types';
import PlayerPhoto from '../PlayerPhoto';
import { HUD } from '../kit';

type Stat = { id: string; label: string; unit: string; get: (p: Player) => number | undefined };
const STATS: Stat[] = [
  { id: 'altura', label: 'Altura', unit: 'cm', get: (p) => p.height },
  { id: 'idade', label: 'Idade', unit: 'anos', get: (p) => (p.death ? undefined : ageFrom(p.birth)) },
  { id: 'clubes', label: 'Clubes na carreira', unit: 'clubes', get: (p) => new Set(p.clubs.map((c) => c.clubId)).size },
  { id: 'fama', label: 'Artigos na Wikipédia', unit: 'idiomas', get: (p) => p.fame },
];

export default function MaisOuMenos({ db, rng, onFinish }: GameProps) {
  const stat = useMemo(() => pick(STATS, rng), [rng]);
  const pool = useMemo(() => db.famous.slice(0, 900).filter((p) => stat.get(p) !== undefined), [db, stat]);
  const [left, setLeft] = useState<Player>(() => pick(pool, rng));
  const [right, setRight] = useState<Player>(() => pick(pool, rng));
  const [streak, setStreak] = useState(0);
  const [reveal, setReveal] = useState<null | boolean>(null);

  const guess = (more: boolean) => {
    if (reveal !== null) return;
    const a = stat.get(left)!, b = stat.get(right)!;
    const ok = a === b || (more ? b > a : b < a);
    setReveal(ok);
    setTimeout(() => {
      if (!ok) return onFinish({ score: streak * 50, correct: streak, total: streak + 1, won: streak >= 8, summary: `Sequência de ${streak} acertos em "${stat.label}". ${right.name}: ${b} ${stat.unit}; ${left.name}: ${a} ${stat.unit}.` });
      setStreak((s) => s + 1);
      setLeft(right);
      let n = pick(pool, rng);
      for (let k = 0; k < 20 && (n.id === right.id || n.id === left.id); k++) n = pick(pool, rng);
      setRight(n);
      setReveal(null);
    }, 1300);
  };

  const card = (p: Player, show: boolean) => (
    <div className="card anim-pop flex flex-col items-center gap-2 p-4 text-center" key={p.id}>
      <PlayerPhoto p={p} size={150} rounded="rounded-2xl" />
      <b className="text-lg leading-tight">{p.name}</b>
      <span className="text-xs text-mute">{p.nationality} · {p.pos}</span>
      <span className={`h-display text-5xl ${show ? 'text-gold' : 'text-dim'}`}>{show ? stat.get(p) : '?'}</span>
      <span className="text-xs text-mute">{stat.unit}</span>
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <HUD items={[{ label: 'Sequência', value: streak, tone: 'gold' }, { label: 'Comparando', value: stat.label }]} />
      <div className="grid grid-cols-2 gap-3">
        {card(left, true)}
        {card(right, reveal !== null)}
      </div>
      <p className="text-center font-semibold">{right.name} tem <span className="text-neon">mais</span> ou <span className="text-gold">menos</span> {stat.label.toLowerCase()} que {left.name}?</p>
      <div className="grid grid-cols-2 gap-3">
        <button className="btn-neon min-h-14 text-lg" disabled={reveal !== null} onClick={() => guess(true)}>▲ Mais</button>
        <button className="btn-gold min-h-14 text-lg" disabled={reveal !== null} onClick={() => guess(false)}>▼ Menos</button>
      </div>
      {reveal !== null && <p className={`text-center text-lg font-extrabold ${reveal ? 'text-neon' : 'text-bad'}`}>{reveal ? 'Acertou!' : 'Errou!'}</p>}
    </div>
  );
}
