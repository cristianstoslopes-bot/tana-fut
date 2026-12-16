'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { allCriteria } from '@/lib/criteria';
import { pick } from '@/lib/rng';
import type { Player } from '@/lib/types';
import PlayerSearch from '../PlayerSearch';
import PlayerPhoto from '../PlayerPhoto';
import { HUD, TimerBar, useCountdown } from '../kit';

const TIME = 150;

export default function ListaCompleta({ db, rng, onFinish }: GameProps) {
  const { c, list } = useMemo(() => {
    const pool = allCriteria(db, 20).filter((x) => x.type === 'clube' || x.type === 'selecao');
    const c = pick(pool, rng);
    return { c, list: db.famous.filter(c.test).slice(0, 10) };
  }, [db, rng]);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState('');
  const [over, setOver] = useState(false);

  const end = (f: Set<string>) => {
    if (over) return;
    setOver(true);
    const n = f.size;
    setTimeout(() => onFinish({ score: n * 30 + (n === 10 ? 200 : 0), correct: n, total: 10, won: n >= 7, summary: `Você achou ${n} dos 10 mais famosos ${c.type === 'clube' ? `que jogaram no ${c.label}` : `da seleção ${c.label}`}.`, lines: list.map((p, k) => `${k + 1}. ${p.name}${f.has(p.id) ? ' ✓' : ''}`) }), 1800);
  };
  const left = useCountdown(TIME, !over, () => end(found), c.key);
  const submit = (p: Player | null, raw: string) => {
    if (over) return;
    if (!p) return setMsg(`Não encontrei "${raw}".`);
    if (found.has(p.id)) return setMsg(`${p.name} já está na lista.`);
    if (!list.some((x) => x.id === p.id)) return setMsg(c.test(p) ? `${p.name} cumpre a condição, mas não está entre os 10 mais famosos.` : `${p.name} não cumpre a condição.`);
    const f = new Set(found).add(p.id);
    setFound(f);
    setMsg(`Boa! ${p.name} está na lista.`);
    if (f.size === 10) end(f);
  };
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <HUD items={[{ label: 'Achados', value: `${found.size}/10` }, { label: 'Tempo', value: left, tone: left <= 15 ? 'bad' : 'neon' }]} />
      <TimerBar left={left} total={TIME} />
      <p className="card p-4 text-center font-bold">Os 10 jogadores mais famosos do banco {c.type === 'clube' ? <>que jogaram no <span className="text-neon">{c.label}</span></> : <>da seleção <span className="text-neon">{c.label}</span></>}</p>
      <p className="text-center text-xs text-dim">“Famoso” = mais artigos na Wikipédia em vários idiomas.</p>
      {!over && <PlayerSearch db={db} onSubmit={submit} resetKey={found.size} />}
      {msg && <p className="text-center text-sm text-mute">{msg}</p>}
      <ol className="grid gap-2 sm:grid-cols-2">
        {list.map((p, k) => {
          const show = found.has(p.id) || over;
          return (
            <li key={p.id} className={`flex items-center gap-3 rounded-xl border p-2 ${found.has(p.id) ? 'border-neon bg-neon/10' : 'border-line bg-panel'}`}>
              <span className="h-display w-6 text-2xl text-gold">{k + 1}</span>
              {show ? <PlayerPhoto p={p} size={40} /> : <span className="grid size-10 place-items-center rounded-xl bg-panel2 text-dim">?</span>}
              <span className="font-bold">{show ? p.name : '· · ·'}</span>
            </li>
          );
        })}
      </ol>
      {!over && <button className="btn-ghost w-full" onClick={() => end(found)}>Desistir e ver a lista</button>}
    </div>
  );
}
