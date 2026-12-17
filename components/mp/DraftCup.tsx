'use client';

import { useMemo, useState } from 'react';
import { tanaIndex, type DB } from '@/lib/data';
import { decideGoals, layoutRows, type MGoal, type MTeam, type Role, type Strength } from '@/lib/match';
import { roundRobin } from '@/lib/leilao';
import type { Player } from '@/lib/types';
import MatchViewer from '../match/MatchViewer';

const KITS: [string, string][] = [
  ['#22E57A', '#04140b'],
  ['#F5C542', '#1a1300'],
  ['#38BDF8', '#062033'],
  ['#F472B6', '#2a0716'],
  ['#A78BFA', '#140a33'],
  ['#FB923C', '#2a1200'],
];

interface CupMatch {
  a: number;
  b: number;
  goals: MGoal[];
  seed: string;
  round: number;
}

/** Time de fut-5 a partir das 5 escolhas do draft (o curinga entra na posição dele). */
function cupTeam(db: DB, nick: string, ids: string[], kit: [string, string]): { team: MTeam; power: Strength } {
  const ps = ids.map((id) => db.byId.get(id)).filter(Boolean) as Player[];
  const by: Record<Role, Player[]> = { GOL: [], DEF: [], MEI: [], ATA: [] };
  for (const p of ps) (p.pos === 'GOL' && by.GOL.length ? by.DEF : by[p.pos]).push(p);
  const rows = (['GOL', 'DEF', 'MEI', 'ATA'] as Role[]).map((r) => by[r].map((p) => ({ id: p.id, name: p.name, role: r, num: p.number }))).filter((r) => r.length);
  let chem = 0;
  for (let i = 0; i < ps.length; i++)
    for (let j = i + 1; j < ps.length; j++) {
      if (ps[i].nationality === ps[j].nationality) chem++;
      if (ps[i].clubs.some((a) => ps[j].clubs.some((b) => b.clubId === a.clubId))) chem++;
    }
  const avg = ps.length ? ps.reduce((a, p) => a + tanaIndex(p), 0) / ps.length : 60;
  const v = avg + Math.min(3, chem * 0.5);
  return { team: { name: nick, color: kit[0], color2: kit[1], players: layoutRows(rows) }, power: { atk: v, def: v } };
}

/**
 * Copa do draft: depois das escolhas, todos jogam contra todos (fut-5) e dá para assistir cada jogo no campo.
 * Tudo é calculado igual em todos os aparelhos a partir do código da sala, sem precisar do anfitrião.
 */
export default function DraftCup({ db, seed, order, picks, nicks }: { db: DB; seed: string; order: string[]; picks: Record<string, string[]>; nicks: Record<string, string> }) {
  const cup = useMemo(() => {
    const teams = order.map((pid, i) => cupTeam(db, nicks[pid] ?? 'Técnico', picks[pid] || [], KITS[i % KITS.length]));
    const idx = order.map((_, i) => String(i));
    const matches: CupMatch[] = [];
    roundRobin(idx).forEach((games, r) =>
      games.forEach(([x, y]) => {
        const a = Number(x),
          b = Number(y);
        const s = `${seed}:copa:${a}x${b}`;
        matches.push({ a, b, round: r, seed: s, goals: decideGoals(s, [teams[a].team, teams[b].team], [teams[a].power, teams[b].power], 1.7) });
      }),
    );
    const table = teams.map(() => ({ j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, pts: 0 }));
    for (const m of matches) {
      const ga = m.goals.filter((g) => g.team === 0).length,
        gb = m.goals.length - ga;
      const A = table[m.a],
        B = table[m.b];
      A.j++;
      B.j++;
      A.gp += ga;
      A.gc += gb;
      B.gp += gb;
      B.gc += ga;
      if (ga > gb) {
        A.v++;
        B.d++;
        A.pts += 3;
      } else if (gb > ga) {
        B.v++;
        A.d++;
        B.pts += 3;
      } else {
        A.e++;
        B.e++;
        A.pts++;
        B.pts++;
      }
    }
    const rank = teams.map((_, i) => i).sort((i, j) => table[j].pts - table[i].pts || table[j].gp - table[j].gc - (table[i].gp - table[i].gc) || table[j].gp - table[i].gp || teams[i].power.atk - teams[j].power.atk);
    return { teams, matches, table, rank };
  }, [db, seed, order, picks, nicks]);
  const [watch, setWatch] = useState<number | null>(null);
  const [seen, setSeen] = useState<Set<number>>(new Set());
  const allSeen = seen.size >= cup.matches.length;
  const [reveal, setReveal] = useState(false);
  const show = (i: number) => reveal || seen.has(i);
  const champ = cup.teams[cup.rank[0]];

  return (
    <section className="space-y-3 text-left">
      <div className="text-center">
        <h3 className="h-display text-3xl">Copa do Draft</h3>
        <p className="text-sm text-mute">Os times de 5 jogam todos contra todos. Assista no campo ou veja a tabela final.</p>
      </div>
      {watch !== null && (
        <div className="card p-3">
          <MatchViewer
            key={watch}
            seed={cup.matches[watch].seed}
            teams={[cup.teams[cup.matches[watch].a].team, cup.teams[cup.matches[watch].b].team]}
            goals={cup.matches[watch].goals}
            strength={[cup.teams[cup.matches[watch].a].power, cup.teams[cup.matches[watch].b].power]}
            title={`Rodada ${cup.matches[watch].round + 1}`}
            onEnd={() => setSeen((s) => new Set(s).add(watch))}
          />
          <button className="btn-ghost mt-2 w-full" onClick={() => setWatch(null)}>
            Fechar o jogo
          </button>
        </div>
      )}
      <ul className="space-y-1.5">
        {cup.matches.map((m, i) => {
          const ga = m.goals.filter((g) => g.team === 0).length,
            gb = m.goals.length - ga;
          return (
            <li key={i} className={`flex items-center gap-2 rounded-xl bg-turf p-2 text-sm ${watch === i ? 'ring-2 ring-gold' : ''}`}>
              <span className="w-8 shrink-0 text-xs text-mute">R{m.round + 1}</span>
              <b className="min-w-0 flex-1 truncate text-right">{cup.teams[m.a].team.name}</b>
              <span className="h-display w-16 shrink-0 rounded bg-panel2 text-center text-xl tabular-nums">{show(i) ? `${ga} × ${gb}` : '? × ?'}</span>
              <b className="min-w-0 flex-1 truncate">{cup.teams[m.b].team.name}</b>
              <button className="shrink-0 rounded-lg border border-neon px-2 py-1 text-xs font-bold text-neon" onClick={() => setWatch(i)}>
                Assistir
              </button>
            </li>
          );
        })}
      </ul>
      {!reveal && !allSeen && (
        <button className="btn-ghost w-full" onClick={() => setReveal(true)}>
          Ver todos os resultados e a tabela
        </button>
      )}
      {(reveal || allSeen) && (
        <div className="card overflow-x-auto p-3">
          <p className="mb-2 text-center font-bold">
            🏆 Campeão da Copa: <span className="text-gold">{champ.team.name}</span>
          </p>
          <table className="w-full text-sm">
            <thead className="text-xs text-mute">
              <tr>
                <th className="text-left">#</th>
                <th className="text-left">Técnico</th>
                <th>J</th>
                <th>V</th>
                <th>E</th>
                <th>D</th>
                <th>SG</th>
                <th>P</th>
              </tr>
            </thead>
            <tbody>
              {cup.rank.map((ti, pos) => {
                const r = cup.table[ti];
                return (
                  <tr key={ti}>
                    <td>{pos + 1}</td>
                    <td className="max-w-[10rem] truncate font-bold">
                      <span className="mr-1 inline-block size-2.5 rounded-full" style={{ background: cup.teams[ti].team.color }} />
                      {cup.teams[ti].team.name}
                    </td>
                    <td className="text-center">{r.j}</td>
                    <td className="text-center">{r.v}</td>
                    <td className="text-center">{r.e}</td>
                    <td className="text-center">{r.d}</td>
                    <td className="text-center">{r.gp - r.gc}</td>
                    <td className="text-center font-bold">{r.pts}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
