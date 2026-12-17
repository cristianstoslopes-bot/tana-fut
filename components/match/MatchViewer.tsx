'use client';

import { useEffect, useRef, useState } from 'react';
import { minuteScript, type MGoal, type MTeam, type Narr, type Script, type Strength } from '@/lib/match';
import MatchPitch from './MatchPitch';

const SPEEDS = [1, 2, 4] as const;

/** Roteiros de minuto em cache (determinísticos, então podem ser guardados entre renderizações). */
const CACHE = new Map<string, Map<number, Script>>();
export function scriptGetter(seed: string, teams: [MTeam, MTeam], goals: MGoal[], strength: [Strength, Strength], n: number) {
  const key = [seed, n, strength.map((x) => `${x.atk}/${x.def}`).join(','), teams.map((tm) => tm.players.map((p) => p.id).join('.')).join(':'), goals.map((g) => `${g.min}${g.team}${g.scorer}`).join(',')].join('|');
  let map = CACHE.get(key);
  if (!map) {
    map = new Map();
    CACHE.set(key, map);
    if (CACHE.size > 40) CACHE.delete(CACHE.keys().next().value!);
  }
  const m0 = map;
  return (min: number): Script => {
    const m = Math.max(1, Math.min(90, min));
    let sc = m0.get(m);
    if (!sc) {
      sc = minuteScript(seed, teams, m, goals, strength, n);
      m0.set(m, sc);
    }
    return sc;
  };
}

/** Lista de lances já acontecidos até o segundo t (mais recentes primeiro). */
export function narrUntil(get: (m: number) => Script, t: number, max = 40): Narr[] {
  const out: Narr[] = [];
  const last = Math.min(90, Math.floor(t / 60) + 1);
  for (let m = last; m >= 1 && out.length < max; m--) {
    const sc = get(m);
    for (let i = sc.narr.length - 1; i >= 0; i--) if (sc.narr[i].t <= t) out.push(sc.narr[i]);
  }
  return out;
}

export function NarrList({ items, teams }: { items: Narr[]; teams: [MTeam, MTeam] }) {
  if (!items.length) return <p className="text-sm text-mute">A bola vai rolar.</p>;
  return (
    <ul className="max-h-64 space-y-1 overflow-y-auto pr-1 text-sm" aria-live="polite">
      {items.map((n, i) => (
        <li key={`${n.t}-${i}`} className={`flex gap-2 ${n.kind === 'goal' ? 'font-extrabold text-gold' : ''}`}>
          <span className="w-8 shrink-0 text-right tabular-nums text-mute">{n.min}&apos;</span>
          <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: n.kind === 'whistle' ? '#9ca3af' : teams[n.team].color }} />
          <span>
            {n.kind === 'goal' ? '⚽ ' : n.kind === 'save' ? '🧤 ' : n.kind === 'miss' ? '❌ ' : n.kind === 'whistle' ? '⏱️ ' : ''}
            {n.text}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Scoreboard({ teams, score, label, pens }: { teams: [MTeam, MTeam]; score: [number, number]; label: string; pens?: [number, number] }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-[#0b1510] p-2">
      <span className="size-4 shrink-0 rounded-full border-2" style={{ background: teams[0].color, borderColor: teams[0].color2 }} />
      <b className="min-w-0 flex-1 truncate text-right text-sm sm:text-base">{teams[0].name}</b>
      <span className="h-display rounded bg-white px-3 text-3xl tabular-nums text-black">
        {score[0]} × {score[1]}
      </span>
      <b className="min-w-0 flex-1 truncate text-sm sm:text-base">{teams[1].name}</b>
      <span className="size-4 shrink-0 rounded-full border-2" style={{ background: teams[1].color, borderColor: teams[1].color2 }} />
      <span className="ml-1 shrink-0 rounded bg-bad px-2 py-0.5 text-xs font-extrabold text-white tabular-nums">
        {label}
        {pens && ` · pên. ${pens[0]}×${pens[1]}`}
      </span>
    </div>
  );
}

/** Estatísticas simples a partir dos lances: posse e finalizações. */
function stats(get: (m: number) => Script, t: number) {
  let own = [0, 0];
  const shots = [0, 0];
  const last = Math.min(90, Math.floor(t / 60) + 1);
  for (let m = 1; m <= last; m++) {
    const sc = get(m);
    for (let i = 1; i < sc.kfs.length; i++) {
      const a = sc.kfs[i - 1],
        b = sc.kfs[i];
      if (b.t > t) break;
      own[a.team] += b.t - a.t;
    }
    for (const n of sc.narr) if (n.t <= t && (n.kind === 'goal' || n.kind === 'miss')) shots[n.team]++;
    for (const n of sc.narr) if (n.t <= t && n.kind === 'save') shots[n.team === 0 ? 1 : 0]++;
  }
  const tot = own[0] + own[1] || 1;
  own = [Math.round((own[0] / tot) * 100), 0];
  own[1] = 100 - own[0];
  return { poss: own, shots };
}

/**
 * Partida completa assistida no campo, com velocidade, pausa e pular para o fim.
 * Os gols já vêm decididos (`goals`); o visual só os mostra.
 */
export default function MatchViewer({
  seed,
  teams,
  goals,
  strength,
  title,
  onEnd,
  autoStart = true,
}: {
  seed: string;
  teams: [MTeam, MTeam];
  goals: MGoal[];
  strength: [Strength, Strength];
  title?: string;
  onEnd?: () => void;
  autoStart?: boolean;
}) {
  const get = scriptGetter(seed, teams, goals, strength, 5);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(autoStart);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const ended = useRef(false);
  const END = 90 * 60;

  useEffect(() => {
    if (!playing) return;
    let raf = 0,
      prev = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      setT((x) => Math.min(END, x + dt * 60 * speed));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, END]);

  useEffect(() => {
    if (t >= END && !ended.current) {
      ended.current = true;
      setPlaying(false);
      onEnd?.();
    }
  }, [t, END, onEnd]);

  const minute = Math.min(90, Math.floor(t / 60) + 1);
  const script = get(minute);
  const narr = narrUntil(get, t);
  const lastGoal = narr.find((n) => n.kind === 'goal');
  const banner = lastGoal && t - lastGoal.t < 9 ? `GOL! ${lastGoal.player ?? ''}` : null;
  const score: [number, number] = [0, 0];
  for (const n of narrUntil(get, t, 999)) if (n.kind === 'goal') score[n.team]++;
  const st = stats(get, t);
  const done = t >= END;

  return (
    <div className="space-y-3">
      {title && <p className="text-center text-sm font-bold text-mute">{title}</p>}
      <Scoreboard teams={teams} score={score} label={done ? 'Fim' : `${minute}'`} />
      <MatchPitch teams={teams} script={script} t={t} banner={banner} />
      <div className="flex flex-wrap items-center justify-center gap-2">
        {!done && (
          <button className="btn-ghost" onClick={() => setPlaying((p) => !p)}>
            {playing ? '⏸ Pausar' : '▶ Continuar'}
          </button>
        )}
        {!done &&
          SPEEDS.map((s) => (
            <button key={s} className={`rounded-lg border px-3 py-2 text-sm font-bold ${speed === s ? 'border-neon bg-neon text-[#04140b]' : 'border-line'}`} onClick={() => setSpeed(s)} aria-pressed={speed === s}>
              {s}x
            </button>
          ))}
        {!done && (
          <button className="btn-ghost" onClick={() => setT(END)}>
            Pular para o fim
          </button>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
        <div className="card p-3">
          <b className="mb-1 block text-sm">Lance a lance</b>
          <NarrList items={narr} teams={teams} />
        </div>
        <div className="card space-y-2 p-3 text-sm">
          <b className="block">Estatísticas</b>
          <StatBar label="Posse" a={st.poss[0]} b={st.poss[1]} suffix="%" teams={teams} />
          <StatBar label="Finalizações" a={st.shots[0]} b={st.shots[1]} teams={teams} />
        </div>
      </div>
    </div>
  );
}

export function StatBar({ label, a, b, suffix = '', teams }: { label: string; a: number; b: number; suffix?: string; teams: [MTeam, MTeam] }) {
  const tot = a + b || 1;
  return (
    <div>
      <div className="flex justify-between text-xs">
        <b>
          {a}
          {suffix}
        </b>
        <span className="text-mute">{label}</span>
        <b>
          {b}
          {suffix}
        </b>
      </div>
      <div className="mt-0.5 flex h-1.5 overflow-hidden rounded bg-panel2">
        <div style={{ width: `${(a / tot) * 100}%`, background: teams[0].color }} />
        <div style={{ width: `${(b / tot) * 100}%`, background: teams[1].color }} />
      </div>
    </div>
  );
}
