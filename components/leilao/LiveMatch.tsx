'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { DB } from '@/lib/data';
import { clubColors } from '@/lib/data';
import { FORMATIONS, MIN_MS, rating, type LState, type Live, type Slot } from '@/lib/leilao';
import { kitColors, layoutRows, type MGoal, type MTeam, type Role, type Strength } from '@/lib/match';
import MatchPitch from '../match/MatchPitch';
import { NarrList, Scoreboard, narrUntil, scriptGetter } from '../match/MatchViewer';

const ROLE: Record<Slot, Role> = { GOL: 'GOL', LD: 'DEF', ZAG: 'DEF', LE: 'DEF', DEF: 'DEF', VOL: 'MEI', MC: 'MEI', MEI: 'MEI', MEIO: 'MEI', PE: 'ATA', PD: 'ATA', ATA: 'ATA', FRENTE: 'ATA' };

/** Time do técnico para o campo: formação, jogadores escalados e cores do escudo escolhido. */
export function managerTeam(db: DB, s: LState, id: string, color: [string, string]): MTeam {
  const m = s.managers[id];
  if (!m) return { name: '—', color: color[0], color2: color[1], players: [] };
  const rows = FORMATIONS[s.size][m.formation] ?? Object.values(FORMATIONS[s.size])[0];
  let k = 0;
  const built = rows.map((row) =>
    row.flatMap((slot) => {
      const pid = m.lineup[k++];
      const p = pid ? db.byId.get(pid) : undefined;
      return p ? [{ id: p.id, name: p.name, role: ROLE[slot], num: p.number }] : [];
    }),
  );
  return { name: m.nick, color: color[0], color2: color[1], players: layoutRows(built.filter((r) => r.length)) };
}

export function managerColors(db: DB, s: LState, a: string, b: string) {
  return kitColors(clubColors(s.managers[a]?.crest) ?? fallback(a), clubColors(s.managers[b]?.crest) ?? fallback(b));
}
const PALETTE = ['#22E57A', '#F5C542', '#38BDF8', '#F472B6', '#A78BFA', '#FB923C', '#F87171', '#2DD4BF'];
function fallback(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return [PALETTE[h % PALETTE.length], '#0b1a12'];
}

/**
 * Jogo ao vivo do campeonato no campo 2D.
 * Os gols vêm do anfitrião (m.events); o campo roda um minuto atrás do placar oficial
 * para nunca mostrar um lance antes de o anfitrião decidir o que aconteceu.
 */
export default function LiveMatch({ db, s, m, index, minute, startedAt, hostNow }: { db: DB; s: LState; m: Live; index: number; minute: number; startedAt: number; hostNow: number }) {
  const crestA = s.managers[m.a]?.crest,
    crestB = s.managers[m.b]?.crest;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const colors = useMemo(() => managerColors(db, s, m.a, m.b), [db, m.a, m.b, crestA, crestB]);
  const ma = s.managers[m.a],
    mb = s.managers[m.b];
  const sigA = `${ma?.formation}|${ma?.lineup.join()}`,
    sigB = `${mb?.formation}|${mb?.lineup.join()}`;
  // a escalação não muda durante o jogo; postura e estilo não mudam o desenho
  const teams = useMemo<[MTeam, MTeam]>(
    () => [managerTeam(db, s, m.a, colors[0]), managerTeam(db, s, m.b, colors[1])],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, m.a, m.b, colors, sigA, sigB],
  );
  // força fixa pela escalação (não pela postura), para o desenho não dar saltos quando alguém muda a tática
  // (técnico que saiu da sala: sem time no campo)
  const ra = s.managers[m.a] ? rating(db, s, m.a) : 60,
    rb = s.managers[m.b] ? rating(db, s, m.b) : 60;
  const strength = useMemo<[Strength, Strength]>(() => [{ atk: ra, def: ra }, { atk: rb, def: rb }], [ra, rb]);
  const goals: MGoal[] = useMemo(() => m.events.map((e) => ({ min: e.min, team: e.team === 'a' ? 0 : 1, scorer: e.scorer })), [m.events]);
  const seed = `${s.seed}:${s.round}:${s.champ?.history.length ?? 0}:${index}`;
  const get = scriptGetter(seed, teams, goals, strength, 3);

  // relógio suave: hora do anfitrião estimada a partir da diferença medida agora
  const skew = useRef(0);
  useEffect(() => {
    skew.current = Date.now() - hostNow;
  }, [hostNow]);
  const [clock, setClock] = useState(0);
  useEffect(() => {
    let raf = 0;
    const step = () => {
      const elapsedMin = (Date.now() - skew.current - startedAt) / MIN_MS;
      setClock(elapsedMin * 60 - 60);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [startedAt]);
  // nunca à frente do que o anfitrião já decidiu
  const t = Math.max(0, Math.min(clock, minute * 60 - 0.001, 90 * 60 - 0.001));
  const curMin = Math.min(90, Math.floor(t / 60) + 1);
  const script = minute >= 1 ? get(curMin) : null;
  const narr = minute >= 1 ? narrUntil(get, t, 12) : [];
  const shownGoals: [number, number] = [0, 0];
  for (const n of narr.length ? narrUntil(get, t, 999) : []) if (n.kind === 'goal') shownGoals[n.team]++;
  const lastGoal = narr.find((n) => n.kind === 'goal');
  const banner = lastGoal && t - lastGoal.t < 150 ? `GOL! ${lastGoal.player ?? ''}` : null;

  if (!teams[0].players.length || !teams[1].players.length) return null;
  return (
    <div className="space-y-2">
      <Scoreboard teams={teams} score={shownGoals} label={minute < 1 ? "0'" : `${curMin}'`} />
      <MatchPitch teams={teams} script={script} t={t} banner={banner} />
      <div className="card p-2">
        <NarrList items={narr} teams={teams} />
      </div>
    </div>
  );
}
