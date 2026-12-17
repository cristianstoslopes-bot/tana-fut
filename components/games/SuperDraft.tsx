'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { sample } from '@/lib/rng';
import { tanaIndex, POS_LABEL } from '@/lib/data';
import type { Player, Pos } from '@/lib/types';
import PlayerPhoto from '../PlayerPhoto';
import { HUD } from '../kit';
import MatchViewer from '../match/MatchViewer';
import { decideGoals, kitColors, layoutRows, type MGoal, type MTeam } from '@/lib/match';

// 4-3-3: linhas de baixo para cima
const SLOTS: { pos: Pos; row: number }[] = [
  { pos: 'GOL', row: 0 },
  { pos: 'DEF', row: 1 }, { pos: 'DEF', row: 1 }, { pos: 'DEF', row: 1 }, { pos: 'DEF', row: 1 },
  { pos: 'MEI', row: 2 }, { pos: 'MEI', row: 2 }, { pos: 'MEI', row: 2 },
  { pos: 'ATA', row: 3 }, { pos: 'ATA', row: 3 }, { pos: 'ATA', row: 3 },
];
const RIVALS = ['Seleção TANA', 'Galácticos do Bairro', 'Várzea FC', 'Os Invencíveis', 'Lendas do Asfalto'];

/** Química: +1 para cada par de jogadores em linhas vizinhas (ou na mesma) que já jogaram juntos no mesmo clube ou são da mesma seleção. */
function chemistry(team: Player[]) {
  let c = 0;
  for (let i = 0; i < team.length; i++)
    for (let j = i + 1; j < team.length; j++) {
      if (Math.abs(SLOTS[i].row - SLOTS[j].row) > 1) continue;
      const a = team[i], b = team[j];
      if (a.nationality === b.nationality) c += 1;
      if (a.clubs.some((s) => b.clubs.some((t) => t.clubId === s.clubId))) c += 1;
    }
  return Math.min(30, c);
}

export default function SuperDraft({ db, rng, onFinish }: GameProps) {
  const options = useMemo(() => {
    const pool = db.famous.slice(0, 600);
    const used = new Set<string>();
    return SLOTS.map((s) => {
      const opts = sample(pool.filter((p) => p.pos === s.pos && !used.has(p.id)), 3, rng);
      opts.forEach((p) => used.add(p.id));
      return opts;
    });
  }, [db, rng]);
  const rival = useMemo(() => {
    const rating = 78 + Math.floor(rng() * 10);
    // elenco do rival: os jogadores com Índice TANA mais perto da força dele, um por vaga do 4-3-3
    const used = new Set(options.flat().map((p) => p.id));
    const near = db.famous.slice(0, 1500).filter((p) => !used.has(p.id) && Math.abs(tanaIndex(p) - rating) <= 3);
    const squad = SLOTS.map((sl) => {
      const c = near.filter((p) => p.pos === sl.pos && !used.has(p.id));
      const p = c.length ? c[Math.floor(rng() * c.length)] : db.famous.find((x) => x.pos === sl.pos && !used.has(x.id))!;
      used.add(p.id);
      return p;
    });
    return { name: RIVALS[Math.floor(rng() * RIVALS.length)], rating, squad, seed: `sd${Math.floor(rng() * 1e9)}` };
  }, [db, rng, options]);
  const [team, setTeam] = useState<Player[]>([]);
  const [match, setMatch] = useState<null | { gf: number; ga: number; ovr: number; chem: number; teams: [MTeam, MTeam]; goals: MGoal[] }>(null);
  const [watched, setWatched] = useState(false);
  const step = team.length;

  const choose = (p: Player) => {
    const t = [...team, p];
    setTeam(t);
    if (t.length === SLOTS.length) {
      const avg = t.reduce((a, x) => a + tanaIndex(x), 0) / t.length;
      const chem = chemistry(t);
      const ovr = Math.round(avg + chem / 6);
      // Partida simulada lance a lance no campo (mesmo motor do leilão)
      const rows = (ps: Player[]) => [0, 1, 2, 3].map((r) => SLOTS.map((sl, i) => ({ sl, i })).filter((x) => x.sl.row === r).map((x) => ({ id: ps[x.i].id, name: ps[x.i].name, role: x.sl.pos, num: ps[x.i].number })));
      const [ca, cb] = kitColors(['#22E57A', '#04140b'], ['#F5C542', '#1a1300']);
      const teams: [MTeam, MTeam] = [
        { name: 'Seu time', color: ca[0], color2: ca[1], players: layoutRows(rows(t)) },
        { name: rival.name, color: cb[0], color2: cb[1], players: layoutRows(rows(rival.squad)) },
      ];
      const goals = decideGoals(rival.seed, teams, [{ atk: ovr, def: ovr }, { atk: rival.rating, def: rival.rating }]);
      const gf = goals.filter((g) => g.team === 0).length,
        ga = goals.length - gf;
      setMatch({ gf, ga, ovr, chem, teams, goals });
    }
  };

  const finish = () => {
    if (!match) return;
    const won = match.gf > match.ga;
    const score = match.ovr * 10 + match.chem * 5 + (won ? 300 : match.gf === match.ga ? 100 : 0) + match.gf * 20;
    onFinish({
      score, correct: won ? 1 : 0, total: 1, won,
      summary: `Força ${match.ovr} · Química ${match.chem}. ${won ? 'Vitória' : match.gf === match.ga ? 'Empate' : 'Derrota'} por ${match.gf} × ${match.ga} contra ${rival.name}.`,
      lines: team.map((p, i) => `${SLOTS[i].pos} · ${p.name} (${tanaIndex(p)})`),
    });
  };

  const rows = [3, 2, 1, 0];
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <HUD items={[{ label: 'Escolhas', value: `${step}/${SLOTS.length}` }, { label: 'Química', value: chemistry(team), tone: 'gold' }, { label: 'Rival', value: rival.rating, tone: 'bad' }]} />
      <div className="bg-field relative rounded-2xl border border-line p-3">
        {rows.map((r) => (
          <div key={r} className="flex justify-center gap-2 py-2">
            {SLOTS.map((s, i) => (s.row !== r ? null : (
              <div key={i} className={`flex w-16 flex-col items-center gap-1 text-center sm:w-20 ${i === step && !match ? 'scale-105' : ''}`}>
                {team[i] ? <PlayerPhoto p={team[i]} size={52} rounded="rounded-full" /> : (
                  <span className={`grid h-[52px] w-[52px] place-items-center rounded-full border-2 border-dashed text-xs font-bold ${i === step ? 'border-gold text-gold' : 'border-line text-dim'}`}>{s.pos}</span>
                )}
                <span className="line-clamp-1 text-[11px] font-bold">{team[i]?.name.split(' ').slice(-1)[0] || ''}</span>
              </div>
            )))}
          </div>
        ))}
      </div>

      {!match && (
        <div className="space-y-2">
          <p className="text-center font-bold">Escolha seu <span className="text-neon">{POS_LABEL[SLOTS[step].pos].toLowerCase()}</span></p>
          <div className="grid grid-cols-3 gap-2">
            {options[step].map((p) => (
              <button key={p.id} className="card anim-pop flex flex-col items-center gap-1 p-3 text-center transition hover:border-neon" onClick={() => choose(p)}>
                <span className="h-display text-3xl text-gold">{tanaIndex(p)}</span>
                <PlayerPhoto p={p} size={80} />
                <b className="text-sm leading-tight">{p.name}</b>
                <span className="text-[11px] text-mute">{p.nationality}</span>
                <span className="line-clamp-1 text-[11px] text-dim">{p.club || p.clubs.at(-1)?.club}</span>
              </button>
            ))}
          </div>
          <p className="text-center text-xs text-dim">Índice TANA (60–99) é calculado pela relevância do jogador (artigos na Wikipédia e prêmios). Não é nota oficial.</p>
        </div>
      )}

      {match && (
        <div className="card anim-rise space-y-3 p-3 sm:p-5">
          <p className="text-center text-sm text-mute">
            Partida simulada · Força {match.ovr} (com química {match.chem}) vs {rival.rating}
          </p>
          <MatchViewer seed={rival.seed} teams={match.teams} goals={match.goals} strength={[{ atk: match.ovr, def: match.ovr }, { atk: rival.rating, def: rival.rating }]} onEnd={() => setWatched(true)} />
          {watched && (
            <p className="h-display text-center text-3xl">
              Seu time <span className="text-neon">{match.gf}</span> × <span className="text-bad">{match.ga}</span> {rival.name}
            </p>
          )}
          <button className="btn-neon w-full" onClick={finish}>
            {watched ? 'Ver resultado' : 'Ver resultado sem assistir'}
          </button>
        </div>
      )}
    </div>
  );
}
