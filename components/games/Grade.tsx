'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { candidates, makeGrid, rarityPoints } from '@/lib/criteria';
import type { Player } from '@/lib/types';
import PlayerSearch from '../PlayerSearch';
import PlayerPhoto from '../PlayerPhoto';
import { HUD } from '../kit';

const TRIES = 9;

export default function Grade({ db, rng, onFinish }: GameProps) {
  const g = useMemo(() => makeGrid(db, rng, 3), [db, rng]);
  const [cells, setCells] = useState<(Player | null)[]>(Array(9).fill(null));
  const [pts, setPts] = useState<number[]>(Array(9).fill(0));
  const [sel, setSel] = useState<number | null>(null);
  const [tries, setTries] = useState(TRIES);
  const [msg, setMsg] = useState('Escolha uma casa.');
  const [over, setOver] = useState(false);

  const end = (c: (Player | null)[], p: number[]) => {
    setOver(true);
    const n = c.filter(Boolean).length;
    const lines = c.map((x, i) => {
      if (x) return `${g.rows[Math.floor(i / 3)].label} × ${g.cols[i % 3].label}: ${x.name} (+${p[i]})`;
      const ex = candidates(db, g.rows[Math.floor(i / 3)], g.cols[i % 3]).sort((a, b) => a.fame - b.fame).slice(0, 3).map((y) => y.name).join(', ');
      return `${g.rows[Math.floor(i / 3)].label} × ${g.cols[i % 3].label}: vazio (ex.: ${ex})`;
    });
    setTimeout(() => onFinish({ score: p.reduce((a, b) => a + b, 0) + (n === 9 ? 150 : 0), correct: n, total: 9, won: n === 9, summary: n === 9 ? 'Grade completa!' : `Você preencheu ${n} de 9 casas.`, lines }), 1200);
  };

  const answer = (p: Player | null, raw: string) => {
    if (sel === null || over) return;
    if (!p) return setMsg(`Não encontrei "${raw}". Escolha uma sugestão (não gasta tentativa).`);
    if (cells.some((c) => c?.id === p.id)) return setMsg(`${p.name} já está na grade (não gasta tentativa).`);
    const r = g.rows[Math.floor(sel / 3)], c = g.cols[sel % 3];
    const t = tries - 1;
    setTries(t);
    if (r.test(p) && c.test(p)) {
      const nc = [...cells];
      nc[sel] = p;
      const np = [...pts];
      np[sel] = rarityPoints(p, candidates(db, r, c));
      setCells(nc);
      setPts(np);
      setMsg(`${p.name} serve! +${np[sel]} (raridade).`);
      setSel(null);
      if (nc.every(Boolean) || t <= 0) end(nc, np);
    } else {
      const fails = [r, c].filter((x) => !x.test(p)).map((x) => `${x.small.toLowerCase()} ${x.label}`);
      setMsg(`${p.name} não cumpre: ${fails.join(' e ')}.`);
      if (t <= 0) end(cells, pts);
    }
  };

  const head = (c: (typeof g.rows)[number]) => (
    <div className="flex min-h-16 flex-col items-center justify-center rounded-xl border border-line bg-turf p-1 text-center">
      <span className="text-[10px] font-bold text-mute sm:text-xs">{c.small}</span>
      <b className="text-xs leading-tight sm:text-sm">{c.label}</b>
    </div>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <HUD items={[{ label: 'Tentativas', value: tries, tone: tries <= 2 ? 'bad' : 'neon' }, { label: 'Casas', value: `${cells.filter(Boolean).length}/9` }, { label: 'Raridade', value: pts.reduce((a, b) => a + b, 0), tone: 'gold' }]} />
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        <div className="h-display grid place-items-center text-xl text-neon">#</div>
        {g.cols.map((c) => <div key={c.key}>{head(c)}</div>)}
        {g.rows.map((r, ri) => (
          <div key={r.key} className="contents">
            {head(r)}
            {g.cols.map((c, ci) => {
              const i = ri * 3 + ci, p = cells[i];
              return (
                <button key={c.key} disabled={!!p || over} onClick={() => { setSel(i); setMsg(`${r.small} ${r.label} + ${c.small.toLowerCase()} ${c.label}`); }} className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border p-1 transition ${p ? 'border-neon bg-neon/15' : sel === i ? 'border-gold bg-gold/10 ring-2 ring-gold' : 'border-line bg-panel hover:border-neon'}`}>
                  {p ? (<><PlayerPhoto p={p} size={48} rounded="rounded-full" /><span className="line-clamp-2 text-[11px] font-bold leading-tight">{p.name}</span><span className="text-[10px] text-gold">+{pts[i]}</span></>) : <span className="text-2xl text-dim">+</span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p className="text-center text-sm text-mute" aria-live="polite">{msg}</p>
      {!over && <PlayerSearch db={db} onSubmit={answer} disabled={sel === null} resetKey={sel} placeholder={sel === null ? 'Escolha uma casa primeiro' : 'Digite o jogador'} />}
      {!over && <button className="btn-ghost w-full" onClick={() => end(cells, pts)}>Encerrar grade</button>}
    </div>
  );
}
