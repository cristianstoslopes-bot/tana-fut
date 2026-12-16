'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { sample } from '@/lib/rng';
import { tanaIndex, POS_LABEL } from '@/lib/data';
import type { Player, Pos } from '@/lib/types';
import PlayerPhoto from '../PlayerPhoto';
import { HUD } from '../kit';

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
    const pool = db.famous.slice(0, 1400);
    const used = new Set<string>();
    return SLOTS.map((s) => {
      const opts = sample(pool.filter((p) => p.pos === s.pos && !used.has(p.id)), 3, rng);
      opts.forEach((p) => used.add(p.id));
      return opts;
    });
  }, [db, rng]);
  const rival = useMemo(() => ({ name: RIVALS[Math.floor(rng() * RIVALS.length)], rating: 78 + Math.floor(rng() * 10) }), [rng]);
  const [team, setTeam] = useState<Player[]>([]);
  const [match, setMatch] = useState<null | { gf: number; ga: number; ovr: number; chem: number }>(null);
  const step = team.length;

  const choose = (p: Player) => {
    const t = [...team, p];
    setTeam(t);
    if (t.length === SLOTS.length) {
      const avg = t.reduce((a, x) => a + tanaIndex(x), 0) / t.length;
      const chem = chemistry(t);
      const ovr = Math.round(avg + chem / 6);
      // Simulação por chances: cada time tem 10 ataques, probabilidade proporcional à força.
      const diff = ovr - rival.rating;
      let gf = 0, ga = 0;
      for (let k = 0; k < 10; k++) {
        if (rng() < 0.17 + diff * 0.012) gf++;
        if (rng() < 0.17 - diff * 0.012) ga++;
      }
      setMatch({ gf, ga, ovr, chem });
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
        <div className="card anim-rise space-y-3 p-5 text-center">
          <p className="text-sm text-mute">Partida simulada</p>
          <p className="h-display text-5xl">Seu time <span className="text-neon">{match.gf}</span> × <span className="text-bad">{match.ga}</span> {rival.name}</p>
          <p className="text-sm">Força {match.ovr} (com química {match.chem}) vs {rival.rating}</p>
          <button className="btn-neon w-full" onClick={finish}>Ver resultado</button>
        </div>
      )}
    </div>
  );
}
