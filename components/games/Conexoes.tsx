'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { allCriteria, type Criterion } from '@/lib/criteria';
import { sample, shuffle } from '@/lib/rng';
import type { Player } from '@/lib/types';
import PlayerPhoto from '../PlayerPhoto';
import { HUD } from '../kit';

const COLORS = ['bg-neon text-[#04140b]', 'bg-gold text-[#1d1503]', 'bg-sky-400 text-[#04131d]', 'bg-violet-400 text-[#150a24]'];

function build(db: GameProps['db'], rng: GameProps['rng']) {
  const pool = allCriteria(db, 10).filter((c) => c.type !== 'posicao' && c.type !== 'decada');
  const top = db.famous.slice(0, 900);
  for (let t = 0; t < 400; t++) {
    const crit: Criterion[] = [];
    for (const c of shuffle(pool, rng)) {
      if (crit.some((x) => x.type === c.type && c.type !== 'clube')) continue;
      if (crit.length && crit.filter((x) => x.type === 'clube').length >= 3 && c.type === 'clube') continue;
      crit.push(c);
      if (crit.length === 4) break;
    }
    if (crit.length < 4) continue;
    // cada jogador escolhido deve cumprir exatamente uma das 4 condições
    const groups: Player[][] = crit.map((c) => top.filter((p) => c.test(p) && crit.filter((o) => o.test(p)).length === 1));
    if (groups.some((g) => g.length < 4)) continue;
    return crit.map((c, i) => ({ c, players: sample(groups[i], 4, rng) }));
  }
  return null;
}

export default function Conexoes({ db, rng, onFinish }: GameProps) {
  const puzzle = useMemo(() => build(db, rng), [db, rng]);
  const tiles = useMemo(() => (puzzle ? shuffle(puzzle.flatMap((g, gi) => g.players.map((p) => ({ p, gi }))), rng) : []), [puzzle, rng]);
  const [sel, setSel] = useState<string[]>([]);
  const [solved, setSolved] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [msg, setMsg] = useState('');
  if (!puzzle) return <p className="card p-6">Não foi possível montar os grupos. Tente de novo.</p>;

  const end = (s: number[], m: number) =>
    setTimeout(
      () =>
        onFinish({
          score: s.length * 100 + (s.length === 4 ? (4 - m) * 50 : 0),
          correct: s.length,
          total: 4,
          won: s.length === 4,
          summary: s.length === 4 ? `Todos os grupos encontrados com ${m} erro(s).` : `Você encontrou ${s.length} de 4 grupos.`,
          lines: puzzle.map((g) => `${g.c.small} ${g.c.label}: ${g.players.map((p) => p.name).join(', ')}`),
        }),
      1400,
    );

  const check = () => {
    const gis = sel.map((id) => tiles.find((t) => t.p.id === id)!.gi);
    if (gis.every((g) => g === gis[0])) {
      const s = [...solved, gis[0]];
      setSolved(s);
      setSel([]);
      setMsg(`Grupo: ${puzzle[gis[0]].c.small} ${puzzle[gis[0]].c.label}`);
      if (s.length === 4) end(s, mistakes);
    } else {
      const counts = Object.values(gis.reduce<Record<number, number>>((a, g) => ((a[g] = (a[g] || 0) + 1), a), {}));
      const m = mistakes + 1;
      setMistakes(m);
      setMsg(Math.max(...counts) === 3 ? 'Quase! Falta só um.' : 'Não é um grupo.');
      if (m >= 4) {
        setSolved([0, 1, 2, 3].filter((x) => solved.includes(x)).concat([0, 1, 2, 3].filter((x) => !solved.includes(x))));
        end(solved, m);
      }
    }
  };

  const open = tiles.filter((t) => !solved.includes(t.gi));
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <HUD items={[{ label: 'Grupos', value: `${solved.length}/4` }, { label: 'Erros restantes', value: 4 - mistakes, tone: 'bad' }]} />
      {solved.map((gi) => (
        <div key={gi} className={`anim-pop rounded-xl px-4 py-3 text-center ${COLORS[gi]}`}>
          <b className="block">{puzzle[gi].c.small} {puzzle[gi].c.label}</b>
          <span className="text-sm">{puzzle[gi].players.map((p) => p.name).join(' · ')}</span>
        </div>
      ))}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {open.map(({ p }) => {
          const on = sel.includes(p.id);
          return (
            <button key={p.id} onClick={() => setSel(on ? sel.filter((x) => x !== p.id) : sel.length < 4 ? [...sel, p.id] : sel)} className={`flex min-h-20 items-center gap-2 rounded-xl border p-2 text-left text-sm font-bold transition ${on ? 'border-gold bg-gold/20' : 'border-line bg-panel hover:border-neon'}`} aria-pressed={on}>
              <PlayerPhoto p={p} size={44} rounded="rounded-lg" />
              <span className="leading-tight">{p.name}</span>
            </button>
          );
        })}
      </div>
      <p className="min-h-6 text-center text-sm text-gold" aria-live="polite">{msg}</p>
      {mistakes < 4 && solved.length < 4 && (
        <div className="flex justify-center gap-2">
          <button className="btn-ghost" onClick={() => setSel([])} disabled={!sel.length}>Limpar</button>
          <button className="btn-neon" onClick={check} disabled={sel.length !== 4}>Confirmar grupo</button>
        </div>
      )}
    </div>
  );
}
