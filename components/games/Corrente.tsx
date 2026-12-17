'use client';

import { useState } from 'react';
import type { GameProps } from './types';
import type { DB } from '@/lib/data';
import { pick, shuffle } from '@/lib/rng';
import type { Player } from '@/lib/types';
import PlayerSearch from '../PlayerSearch';
import PlayerPhoto from '../PlayerPhoto';
import { HUD } from '../kit';

const NOW = new Date().getFullYear();
const MAX_STEPS = 6;

function span(p: Player, s: Player['clubs'][number], last: boolean): [number, number] | null {
  if (!s.from) return null;
  const to = s.to ?? (p.active && last ? NOW : s.from + 2);
  return [s.from, Math.max(s.from, to)];
}
/** Companheiros de equipe: mesmo clube com períodos que se cruzam (pelo menos 1 ano). */
export function teammateClub(a: Player, b: Player): string | null {
  for (let i = 0; i < a.clubs.length; i++) {
    const sa = span(a, a.clubs[i], i === a.clubs.length - 1);
    if (!sa) continue;
    for (let j = 0; j < b.clubs.length; j++) {
      if (b.clubs[j].clubId !== a.clubs[i].clubId) continue;
      const sb = span(b, b.clubs[j], j === b.clubs.length - 1);
      if (sb && Math.min(sa[1], sb[1]) - Math.max(sa[0], sb[0]) >= 1) return a.clubs[i].club;
    }
  }
  return null;
}

function graph(db: DB, pool: Player[]) {
  const byClub = new Map<string, Player[]>();
  for (const p of pool) for (const c of new Set(p.clubs.map((s) => s.clubId))) (byClub.get(c) || byClub.set(c, []).get(c)!).push(p);
  const adj = new Map<string, Player[]>();
  for (const p of pool) {
    const out = new Map<string, Player>();
    for (const c of new Set(p.clubs.map((s) => s.clubId))) for (const q of byClub.get(c) || []) if (q.id !== p.id && teammateClub(p, q)) out.set(q.id, q);
    adj.set(p.id, [...out.values()]);
  }
  void db;
  return adj;
}

export default function Corrente({ db, rng, onFinish }: GameProps) {
  const { start, target, best } = useState(() => {
    const pool = db.famous.slice(0, 400);
    const adj = graph(db, pool);
    for (let t = 0; t < 200; t++) {
      const a = pick(pool.slice(0, 300), rng);
      // BFS
      const dist = new Map([[a.id, 0]]);
      const q = [a];
      while (q.length) {
        const x = q.shift()!;
        const d = dist.get(x.id)!;
        if (d >= 3) continue;
        for (const y of adj.get(x.id) || []) if (!dist.has(y.id)) { dist.set(y.id, d + 1); q.push(y); }
      }
      const far = shuffle(pool.slice(0, 300).filter((p) => dist.get(p.id) === 3 || dist.get(p.id) === 2), rng);
      if (far.length) return { start: a, target: far[0], best: dist.get(far[0].id)! };
    }
    return { start: pool[0], target: pool[1], best: 1 };
  })[0];
  const [chain, setChain] = useState<{ p: Player; club?: string }[]>([{ p: start }]);
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState(false);
  const cur = chain[chain.length - 1].p;

  const add = (p: Player | null, raw: string) => {
    if (done) return;
    if (!p) return setMsg(`Não encontrei "${raw}".`);
    if (chain.some((c) => c.p.id === p.id)) return setMsg('Esse jogador já está na corrente.');
    const club = teammateClub(cur, p);
    if (!club) return setMsg(`${p.name} não foi companheiro de ${cur.name} no mesmo clube e na mesma época (segundo a Wikidata).`);
    const c = [...chain, { p, club }];
    setChain(c);
    setMsg('');
    const steps = c.length - 1;
    const reached = !!teammateClub(p, target) || p.id === target.id;
    if (reached || steps >= MAX_STEPS) {
      const final = reached && p.id !== target.id ? [...c, { p: target, club: teammateClub(p, target)! }] : c;
      if (reached && p.id !== target.id) setChain(final);
      setDone(true);
      const links = final.length - 1;
      setTimeout(() => onFinish({ score: reached ? Math.max(50, 300 - (links - best) * 60) : 0, correct: reached ? 1 : 0, total: 1, won: reached, summary: reached ? `Corrente fechada em ${links} elos (o mínimo possível era ${best}).` : `Não chegou em ${target.name} em ${MAX_STEPS} elos.`, lines: final.map((x) => `${x.p.name}${x.club ? ` (via ${x.club})` : ''}`) }), 1500);
    }
  };
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <HUD items={[{ label: 'Elos', value: `${chain.length - 1}/${MAX_STEPS}` }, { label: 'Mínimo', value: best, tone: 'gold' }]} />
      <div className="card grid grid-cols-[1fr_auto_1fr] items-center gap-3 p-4 text-center">
        <div className="flex flex-col items-center gap-1"><PlayerPhoto p={start} size={72} /><b>{start.name}</b></div>
        <span className="h-display text-4xl text-neon">→</span>
        <div className="flex flex-col items-center gap-1"><PlayerPhoto p={target} size={72} /><b>{target.name}</b></div>
      </div>
      <p className="text-sm text-mute">Ligue os dois jogadores por companheiros de time: cada jogador que você digitar precisa ter jogado no mesmo clube, na mesma época, que o anterior. Quando chegar a alguém que foi companheiro de {target.name}, a corrente fecha.</p>
      <ol className="space-y-1">
        {chain.map((c, k) => (
          <li key={c.p.id} className="flex items-center gap-2 rounded-lg bg-turf px-3 py-2 text-sm">
            <span className="text-gold">{k}</span><b>{c.p.name}</b>{c.club && <span className="text-mute">via {c.club}</span>}
          </li>
        ))}
      </ol>
      {!done && <PlayerSearch db={db} onSubmit={add} resetKey={chain.length} placeholder={`Companheiro de ${cur.name}`} />}
      {msg && <p className="text-sm text-bad">{msg}</p>}
      {!done && chain.length > 1 && <button className="btn-ghost w-full" onClick={() => setChain(chain.slice(0, -1))}>Desfazer último elo</button>}
    </div>
  );
}
