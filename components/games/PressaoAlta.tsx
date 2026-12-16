'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { allCriteria } from '@/lib/criteria';
import { shuffle } from '@/lib/rng';
import type { Player } from '@/lib/types';
import PlayerSearch from '../PlayerSearch';
import { HUD, TimerBar, useCountdown } from '../kit';

const TIME = 90;
const GOAL = 10;

export default function PressaoAlta({ db, rng, onFinish }: GameProps) {
  const cats = useMemo(() => shuffle(allCriteria(db, 15).filter((c) => c.type !== 'posicao'), rng).slice(0, 60), [db, rng]);
  const [i, setI] = useState(0);
  const [hits, setHits] = useState(0);
  const [used, setUsed] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState('');
  const [skips, setSkips] = useState(3);
  const [over, setOver] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const c = cats[i % cats.length];
  const finish = () => {
    if (over) return;
    setOver(true);
    onFinish({ score: hits * 40 + (hits >= GOAL ? 150 : 0), correct: hits, total: Math.max(hits, GOAL), won: hits >= GOAL, summary: hits >= GOAL ? `Meta batida: ${hits} acertos!` : `Você fez ${hits} de ${GOAL} da meta.`, lines: log });
  };
  const left = useCountdown(TIME, !over, finish, cats.length);

  const submit = (p: Player | null, text: string) => {
    if (over) return;
    if (!p) return setMsg(`Não encontrei "${text}".`);
    if (used.has(p.id)) return setMsg('Jogador já usado nesta partida.');
    if (!c.test(p)) return setMsg(`${p.name} não serve para "${c.small} ${c.label}".`);
    setUsed(new Set(used).add(p.id));
    setHits(hits + 1);
    setLog([...log, `${c.small} ${c.label}: ${p.name}`]);
    setMsg(`✓ ${p.name}`);
    setI(i + 1);
  };
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <HUD items={[{ label: 'Acertos', value: `${hits}/${GOAL}`, tone: hits >= GOAL ? 'gold' : 'neon' }, { label: 'Tempo', value: left, tone: left <= 10 ? 'bad' : 'neon' }]} />
      <TimerBar left={left} total={TIME} />
      <div className="card anim-pop p-6 text-center" key={c.key + i}>
        <p className="text-sm text-mute">{c.small}</p>
        <p className="h-display text-5xl text-neon">{c.label}</p>
      </div>
      {!over && <PlayerSearch db={db} onSubmit={submit} resetKey={i} />}
      {msg && <p className="text-center text-sm text-mute">{msg}</p>}
      {!over && <button className="btn-ghost w-full" disabled={!skips} onClick={() => { setSkips(skips - 1); setI(i + 1); setMsg('Categoria pulada.'); }}>Pular categoria ({skips} restante{skips === 1 ? '' : 's'})</button>}
    </div>
  );
}
