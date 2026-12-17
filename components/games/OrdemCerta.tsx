'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { pick, sample } from '@/lib/rng';
import { ageFrom } from '@/lib/text';
import type { Player } from '@/lib/types';
import PlayerPhoto from '../PlayerPhoto';
import { HUD } from '../kit';

const KINDS = [
  { label: 'altura (maior primeiro)', unit: 'cm', get: (p: Player) => p.height },
  { label: 'idade (mais velho primeiro)', unit: 'anos', get: (p: Player) => (p.death ? undefined : ageFrom(p.birth)) },
  { label: 'fama: artigos na Wikipédia (mais primeiro)', unit: 'idiomas', get: (p: Player) => p.fame },
  { label: 'número de clubes (mais primeiro)', unit: 'clubes', get: (p: Player) => new Set(p.clubs.map((c) => c.clubId)).size },
];
const ROUNDS = 5;

export default function OrdemCerta({ db, rng, onFinish }: GameProps) {
  const rounds = useMemo(
    () =>
      Array.from({ length: ROUNDS }, () => {
        const k = pick(KINDS, rng);
        let ps: Player[] = [];
        for (let t = 0; t < 50; t++) {
          ps = sample(db.famous.slice(0, 300).filter((p) => k.get(p) !== undefined), 5, rng);
          if (new Set(ps.map(k.get)).size === 5) break;
        }
        return { k, ps };
      }),
    [db, rng],
  );
  const [i, setI] = useState(0);
  const [order, setOrder] = useState<Player[]>(rounds[0].ps);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const r = rounds[i];
  const correct = useMemo(() => [...r.ps].sort((a, b) => r.k.get(b)! - r.k.get(a)!), [r]);
  const move = (from: number, d: number) => {
    const to = from + d;
    if (to < 0 || to >= order.length || checked) return;
    const o = [...order];
    [o[from], o[to]] = [o[to], o[from]];
    setOrder(o);
  };
  const right = order.filter((p, k) => p.id === correct[k].id || r.k.get(p) === r.k.get(correct[k])).length;
  const check = () => {
    setChecked(true);
    setScore((s) => s + right * 20 + (right === 5 ? 50 : 0));
    setHits((h) => h + (right === 5 ? 1 : 0));
  };
  const next = () => {
    if (i + 1 >= rounds.length) return onFinish({ score, correct: hits, total: rounds.length, won: hits >= 3, summary: `${hits} de ${rounds.length} rodadas na ordem perfeita.` });
    setI(i + 1);
    setOrder(rounds[i + 1].ps);
    setChecked(false);
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <HUD items={[{ label: 'Rodada', value: `${i + 1}/${rounds.length}` }, { label: 'Pontos', value: score, tone: 'gold' }]} />
      <p className="card p-4 text-center font-bold">Ordene por <span className="text-neon">{r.k.label}</span></p>
      <ol className="space-y-2">
        {order.map((p, k) => {
          const ok = checked && (p.id === correct[k].id || r.k.get(p) === r.k.get(correct[k]));
          return (
            <li key={p.id} className={`flex items-center gap-3 rounded-xl border p-2 ${checked ? (ok ? 'border-neon bg-neon/10' : 'border-bad bg-bad/10') : 'border-line bg-panel'}`}>
              <span className="h-display w-6 text-center text-2xl text-gold">{k + 1}</span>
              <PlayerPhoto p={p} size={48} />
              <span className="flex-1 font-bold leading-tight">{p.name}{checked && <span className="block text-sm text-mute">{r.k.get(p)} {r.k.unit}</span>}</span>
              {!checked && (
                <span className="flex flex-col gap-1">
                  <button className="btn h-9 min-h-0 px-3" aria-label={`Subir ${p.name}`} disabled={k === 0} onClick={() => move(k, -1)}>▲</button>
                  <button className="btn h-9 min-h-0 px-3" aria-label={`Descer ${p.name}`} disabled={k === order.length - 1} onClick={() => move(k, 1)}>▼</button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {!checked ? <button className="btn-neon w-full" onClick={check}>Confirmar ordem</button> : (
        <>
          <p className="text-center font-bold">{right}/5 posições certas · +{right * 20 + (right === 5 ? 50 : 0)}</p>
          <button className="btn-neon w-full" onClick={next}>{i + 1 >= rounds.length ? 'Ver resultado' : 'Próxima rodada'}</button>
        </>
      )}
    </div>
  );
}
