'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { pick } from '@/lib/rng';
import { birthYear } from '@/lib/data';
import type { Player } from '@/lib/types';
import PlayerSearch from '../PlayerSearch';
import PlayerPhoto from '../PlayerPhoto';
import { HUD } from '../kit';

const MAX = 15;

/** Proximidade 0–100 entre dois jogadores, só com fatos do banco. */
function warmth(g: Player, s: Player) {
  if (g.id === s.id) return 100;
  let w = 0;
  if (g.nationality === s.nationality) w += 25;
  else if (g.region === s.region) w += 10;
  if (g.pos === s.pos) w += 15;
  const shared = new Set(g.clubs.map((c) => c.clubId).filter((id) => s.clubs.some((d) => d.clubId === id))).size;
  w += Math.min(36, shared * 12);
  const a = birthYear(g), b = birthYear(s);
  if (a && b) w += Math.max(0, 15 - 3 * Math.abs(a - b));
  if (g.active && s.active && g.clubId === s.clubId) w += 8;
  return Math.min(99, w);
}

export default function Temperatura({ db, rng, onFinish }: GameProps) {
  const secret = useMemo(() => pick(db.famous.slice(0, 400), rng), [db, rng]);
  const [list, setList] = useState<{ p: Player; w: number }[]>([]);
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState(false);
  const guess = (p: Player | null, raw: string) => {
    if (done) return;
    if (!p) return setMsg(`Não encontrei "${raw}".`);
    if (list.some((x) => x.p.id === p.id)) return setMsg('Já chutado.');
    const w = warmth(p, secret);
    const l = [...list, { p, w }].sort((a, b) => b.w - a.w);
    setList(l);
    setMsg(`${p.name}: ${w}°`);
    if (w === 100 || l.length >= MAX) {
      setDone(true);
      setTimeout(() => onFinish({ score: w === 100 ? Math.max(40, 220 - l.length * 12) : 0, correct: w === 100 ? 1 : 0, total: 1, won: w === 100, summary: w === 100 ? `Achou ${secret.name} em ${l.length} chutes.` : `Era ${secret.name}. O mais quente foi ${l[0].p.name} (${l[0].w}°).` }), 1400);
    }
  };
  const color = (w: number) => (w >= 70 ? '#f87171' : w >= 45 ? '#f5c542' : w >= 25 ? '#22e57a' : '#38bdf8');
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <HUD items={[{ label: 'Chutes', value: `${list.length}/${MAX}` }, { label: 'Mais quente', value: list[0] ? `${list[0].w}°` : '—', tone: 'gold' }]} />
      <p className="card p-4 text-sm text-mute">Existe um jogador secreto. Cada chute recebe uma temperatura de 0° a 100°: mesma seleção, mesma posição, clubes em comum e idade parecida esquentam. 100° é acertar.</p>
      {!done && <PlayerSearch db={db} onSubmit={guess} resetKey={list.length} />}
      {msg && <p className="text-center text-sm font-bold">{msg}</p>}
      {done && <div className="card flex items-center gap-3 p-3"><PlayerPhoto p={secret} size={56} /><b>Secreto: {secret.name}</b></div>}
      <ul className="space-y-1.5">
        {list.map(({ p, w }) => (
          <li key={p.id} className="relative overflow-hidden rounded-xl border border-line bg-panel px-3 py-2">
            <span className="absolute inset-y-0 left-0 opacity-25" style={{ width: `${w}%`, background: color(w) }} />
            <span className="relative flex justify-between font-semibold"><span>{p.name}</span><span style={{ color: color(w) }}>{w}°</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
