'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { candidates, makeGrid } from '@/lib/criteria';
import type { Player } from '@/lib/types';
import PlayerSearch from '../PlayerSearch';
import { HUD } from '../kit';

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

export default function JogoDaVelha({ db, rng, onFinish }: GameProps) {
  const g = useMemo(() => makeGrid(db, rng, 3), [db, rng]);
  const [names, setNames] = useState<[string, string]>(['Jogador X', 'Jogador O']);
  const [started, setStarted] = useState(false);
  const [cells, setCells] = useState<({ who: 0 | 1; p: Player } | null)[]>(Array(9).fill(null));
  const [turn, setTurn] = useState<0 | 1>(0);
  const [sel, setSel] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [score, setScore] = useState<[number, number]>([0, 0]);

  const winner = (c: typeof cells) => LINES.find((l) => l.every((k) => c[k] && c[k]!.who === c[l[0]]!.who));
  const end = (c: typeof cells, w: 0 | 1 | null) => {
    const s: [number, number] = [...score] as [number, number];
    if (w !== null) s[w]++;
    setScore(s);
    setTimeout(() => onFinish({ score: c.filter(Boolean).length * 20 + (w !== null ? 100 : 0), correct: c.filter(Boolean).length, total: 9, won: w !== null, summary: w !== null ? `${names[w]} venceu o jogo da velha!` : 'Deu velha: empate.', lines: c.map((x, k) => `${g.rows[Math.floor(k / 3)].label} × ${g.cols[k % 3].label}: ${x ? `${x.p.name} (${x.who ? 'O' : 'X'})` : '—'}`) }), 1500);
  };
  const play = (p: Player | null, raw: string) => {
    if (sel === null) return;
    if (!p) return setMsg(`Não encontrei "${raw}".`);
    if (cells.some((c) => c?.p.id === p.id)) return setMsg('Esse jogador já foi usado.');
    const r = g.rows[Math.floor(sel / 3)], col = g.cols[sel % 3];
    if (!(r.test(p) && col.test(p))) {
      setMsg(`${p.name} não serve. Vez de ${names[turn ? 0 : 1]}.`);
      setTurn(turn ? 0 : 1);
      setSel(null);
      return;
    }
    const c = [...cells];
    c[sel] = { who: turn, p };
    setCells(c);
    setSel(null);
    const w = winner(c);
    if (w) return end(c, turn);
    if (c.every(Boolean)) return end(c, null);
    setMsg(`${p.name} marcou para ${names[turn]}. Vez de ${names[turn ? 0 : 1]}.`);
    setTurn(turn ? 0 : 1);
  };

  if (!started)
    return (
      <form className="card mx-auto max-w-md space-y-3 p-6" onSubmit={(e) => { e.preventDefault(); setStarted(true); }}>
        <p className="text-mute">Dois jogadores no mesmo aparelho. Revezem o celular a cada jogada.</p>
        {[0, 1].map((k) => (
          <label key={k} className="block text-sm">{k ? 'O' : 'X'}<input className="input mt-1 w-full" maxLength={16} value={names[k]} onChange={(e) => { const n = [...names] as [string, string]; n[k] = e.target.value || (k ? 'Jogador O' : 'Jogador X'); setNames(n); }} /></label>
        ))}
        <button className="btn-neon w-full">Começar</button>
      </form>
    );
  const w = winner(cells);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <HUD items={[{ label: 'Vez de', value: `${turn ? 'O' : 'X'} · ${names[turn]}`, tone: turn ? 'gold' : 'neon' }, { label: 'Casas', value: `${cells.filter(Boolean).length}/9` }]} />
      <div className="grid grid-cols-4 gap-1.5">
        <div />
        {g.cols.map((c) => <div key={c.key} className="flex min-h-14 flex-col items-center justify-center rounded-xl border border-line bg-turf p-1 text-center"><span className="text-[10px] text-mute">{c.small}</span><b className="text-xs leading-tight sm:text-sm">{c.label}</b></div>)}
        {g.rows.map((r, ri) => (
          <div key={r.key} className="contents">
            <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-turf p-1 text-center"><span className="text-[10px] text-mute">{r.small}</span><b className="text-xs leading-tight sm:text-sm">{r.label}</b></div>
            {g.cols.map((c, ci) => {
              const k = ri * 3 + ci, x = cells[k];
              const win = w?.includes(k);
              return (
                <button key={c.key} disabled={!!x || !!w} onClick={() => { setSel(k); setMsg(`${r.small} ${r.label} + ${c.small.toLowerCase()} ${c.label} (${candidates(db, r, c).length} respostas possíveis)`); }}
                  className={`flex aspect-square flex-col items-center justify-center rounded-xl border p-1 ${x ? (x.who ? 'border-gold bg-gold/15' : 'border-neon bg-neon/15') : sel === k ? 'border-gold ring-2 ring-gold' : 'border-line bg-panel hover:border-neon'} ${win ? 'scale-105' : ''}`}>
                  {x ? <><span className={`h-display text-5xl ${x.who ? 'text-gold' : 'text-neon'}`}>{x.who ? 'O' : 'X'}</span><span className="line-clamp-1 text-[10px]">{x.p.name}</span></> : <span className="text-dim">+</span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p className="text-center text-sm text-mute" aria-live="polite">{msg || 'Escolha uma casa e diga um jogador que cumpra linha e coluna. Errou, perde a vez.'}</p>
      {!w && <PlayerSearch db={db} onSubmit={play} disabled={sel === null} resetKey={`${sel}-${turn}`} placeholder={sel === null ? 'Escolha uma casa' : `${names[turn]}, digite o jogador`} />}
      {!w && <button className="btn-ghost w-full" onClick={() => { setTurn(turn ? 0 : 1); setSel(null); setMsg(`${names[turn]} passou a vez.`); }}>Passar a vez</button>}
    </div>
  );
}
