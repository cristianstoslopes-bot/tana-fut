'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { LINEUPS } from '@/lib/lineups';
import { pick } from '@/lib/rng';
import { matchesAnswer } from '@/lib/text';
import { Feedback, HUD, TimerBar, useCountdown } from '../kit';

const TIME = 180;
const ROWS: Record<string, number> = { GOL: 0, DEF: 1, MEI: 2, ATA: 3 };

export default function EscalacaoPerdida({ rng, onFinish }: GameProps) {
  const lu = useMemo(() => pick(LINEUPS, rng), [rng]);
  const [found, setFound] = useState<Set<number>>(new Set());
  const [q, setQ] = useState('');
  const [fb, setFb] = useState<{ ok: boolean; t: string } | null>(null);
  const [over, setOver] = useState(false);
  const end = (f = found) => {
    if (over) return;
    setOver(true);
    const n = f.size;
    setTimeout(() => onFinish({ score: n * 10 + (n === 11 ? 50 : 0) + (n === 11 ? left : 0), correct: n, total: 11, won: n >= 8, summary: `${lu.team} · ${lu.match}: você lembrou ${n} de 11 titulares.`, lines: lu.players.map((p, i) => `${f.has(i) ? '✔' : '✘'} ${p.name}`) }), 1500);
  };
  const left = useCountdown(TIME, !over, () => end(), lu.id);

  const guess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim() || over) return;
    const idx = lu.players.findIndex((p, i) => !found.has(i) && matchesAnswer(q, p.accept));
    if (idx >= 0) {
      const nf = new Set(found).add(idx);
      setFound(nf);
      setFb({ ok: true, t: `${lu.players[idx].name} estava em campo!` });
      if (nf.size === 11) end(nf);
    } else {
      const dup = lu.players.some((p, i) => found.has(i) && matchesAnswer(q, p.accept));
      setFb({ ok: false, t: dup ? 'Esse você já achou.' : `"${q}" não era titular nessa partida.` });
    }
    setQ('');
  };

  const rows = [0, 1, 2, 3].map((r) => lu.players.map((p, i) => ({ p, i })).filter((x) => ROWS[x.p.pos] === r));
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <HUD items={[{ label: 'Encontrados', value: `${found.size}/11` }, { label: 'Tempo', value: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, tone: left < 30 ? 'bad' : 'gold' }]} />
      <TimerBar left={left} total={TIME} />
      <div className="card p-4 text-center">
        <p className="text-sm font-bold text-mute">{lu.title} · {lu.date}</p>
        <p className="h-display text-3xl">{lu.match}</p>
        <p className="text-sm text-mute">Escalação do <b className="text-gold">{lu.team}</b> · {lu.formation}</p>
      </div>
      <div className="relative overflow-hidden rounded-2xl border border-line bg-[repeating-linear-gradient(0deg,#0d3b25_0_48px,#0f4329_48px_96px)] p-3">
        <div className="pointer-events-none absolute inset-x-6 top-1/2 h-px bg-white/20" />
        <div className="flex flex-col-reverse gap-3">
          {rows.map((row, r) => (
            <div key={r} className="flex flex-wrap justify-center gap-2">
              {row.map(({ p, i }) => (
                <div key={i} className={`min-w-[86px] rounded-lg border px-2 py-2 text-center text-xs font-bold ${found.has(i) ? 'anim-pop border-neon bg-neon text-[#04140b]' : over ? 'border-bad/60 bg-black/40 text-red-200' : 'border-white/20 bg-black/40 text-white/40'}`}>
                  <span className="block text-[10px] opacity-70">{p.pos}</span>
                  {found.has(i) || over ? p.name : '?'}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      {!over && (
        <form onSubmit={guess} className="flex gap-2">
          <input className="input w-full" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Digite um titular (sobrenome ou apelido)" maxLength={40} autoFocus autoComplete="off" />
          <button className="btn-neon">Chutar</button>
          <button type="button" className="btn-ghost" onClick={() => end()}>Desistir</button>
        </form>
      )}
      <Feedback ok={fb?.ok ?? null}>{fb?.t}</Feedback>
    </div>
  );
}
