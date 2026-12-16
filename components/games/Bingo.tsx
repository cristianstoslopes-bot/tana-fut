'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { allCriteria } from '@/lib/criteria';
import { pick, shuffle } from '@/lib/rng';
import type { Player } from '@/lib/types';
import PlayerPhoto from '../PlayerPhoto';
import { HUD } from '../kit';

const MAX_DRAWS = 40;

export default function Bingo({ db, rng, onFinish }: GameProps) {
  // Modo fácil: só jogadores bem conhecidos e casas que muitos deles cumprem (clubes grandes, seleções comuns).
  const deck = useMemo(() => db.famous.filter((p) => p.photo).slice(0, 350), [db]);
  const cells = useMemo(() => {
    const scored = allCriteria(db, 15).map((c) => ({ c, k: deck.filter(c.test).length }));
    const LIMIT: Record<string, number> = { clube: 7, selecao: 4, posicao: 2, decada: 2, premio: 1 };
    for (const min of [25, 18, 12, 6]) {
      const pool = shuffle(scored.filter((x) => x.k >= min && (x.c.type !== 'premio' || x.k >= 30)), rng);
      const out = [];
      const perType: Record<string, number> = {};
      for (const { c } of pool) {
        if ((perType[c.type] || 0) >= LIMIT[c.type]) continue;
        perType[c.type] = (perType[c.type] || 0) + 1;
        out.push(c);
        if (out.length === 16) break;
      }
      if (out.length === 16) return out;
    }
    return shuffle(allCriteria(db, 15), rng).slice(0, 16);
  }, [db, rng, deck]);
  const [filled, setFilled] = useState<(Player | null)[]>(() => Array(16).fill(null));
  const [used, setUsed] = useState<Set<string>>(new Set());
  const draw = (f = filled, u = used): Player => {
    const open = cells.filter((_, i) => !f[i]);
    const fresh = deck.filter((p) => !u.has(p.id));
    const fitting = fresh.filter((p) => open.some((c) => c.test(p)));
    return rng() < 0.9 && fitting.length ? pick(fitting, rng) : pick(fresh, rng);
  };
  const [cur, setCur] = useState<Player>(() => draw());
  const [draws, setDraws] = useState(1);
  const [lives, setLives] = useState(3);
  const [msg, setMsg] = useState('');
  const [bad, setBad] = useState<number | null>(null);

  const finish = (f: (Player | null)[], d: number, l: number) => {
    const n = f.filter(Boolean).length;
    const full = n === 16;
    onFinish({ score: n * 40 + (full ? Math.max(0, MAX_DRAWS - d) * 15 + 100 : 0), correct: n, total: 16, won: full, summary: full ? `Cartela completa com ${d} jogadores sorteados!` : `Você preencheu ${n} de 16 casas${l <= 0 ? ' e perdeu as 3 vidas' : ''}.` });
  };

  const advance = (f: (Player | null)[], u: Set<string>, l: number) => {
    const d = draws + 1;
    if (f.every(Boolean) || l <= 0 || d > MAX_DRAWS) return finish(f, draws, l);
    setDraws(d);
    setCur(draw(f, u));
  };

  const place = (i: number) => {
    if (filled[i]) return;
    const u = new Set(used).add(cur.id);
    setUsed(u);
    if (cells[i].test(cur)) {
      const f = [...filled];
      f[i] = cur;
      setFilled(f);
      setMsg(`${cur.name} encaixou em "${cells[i].small} ${cells[i].label}".`);
      advance(f, u, lives);
    } else {
      const l = lives - 1;
      setLives(l);
      setBad(i);
      setTimeout(() => setBad(null), 400);
      setMsg(`${cur.name} não cumpre "${cells[i].small} ${cells[i].label}". −1 vida.`);
      advance(filled, u, l);
    }
  };
  const skip = () => {
    const u = new Set(used).add(cur.id);
    setUsed(u);
    setMsg(`Você pulou ${cur.name}.`);
    advance(filled, u, lives);
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-4 lg:grid-cols-[1fr_320px]">
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {cells.map((c, i) => (
          <button key={c.key} onClick={() => place(i)} disabled={!!filled[i]} className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border p-1 text-center transition ${filled[i] ? 'border-neon bg-neon/15' : 'border-line bg-panel hover:border-gold'} ${bad === i ? 'anim-shake border-bad' : ''}`}>
            {filled[i] ? (
              <>
                <PlayerPhoto p={filled[i]!} size={44} rounded="rounded-full" />
                <span className="line-clamp-2 text-[11px] font-bold leading-tight text-neon">{filled[i]!.name}</span>
              </>
            ) : (
              <>
                <span className="text-[10px] font-semibold text-mute sm:text-xs">{c.small}</span>
                <b className="text-xs leading-tight sm:text-sm">{c.label}</b>
              </>
            )}
          </button>
        ))}
      </div>
      <aside className="space-y-3">
        <HUD items={[{ label: 'Sorteados', value: `${draws}/${MAX_DRAWS}` }, { label: 'Vidas', value: '♥'.repeat(lives) || '0', tone: 'bad' }]} />
        <div className="card anim-pop flex flex-col items-center gap-2 p-4 text-center" key={cur.id}>
          <p className="text-xs font-bold text-mute">Jogador sorteado</p>
          <PlayerPhoto p={cur} size={120} />
          <b className="text-lg leading-tight">{cur.name}</b>
          <p className="text-xs text-mute">{cur.pos} · {cur.nationality} · {cur.birth?.slice(0, 4)}</p>
          <Career p={cur} />
          <button className="btn-ghost mt-1 w-full" onClick={skip}>Pular jogador</button>
        </div>
        <p className="min-h-10 text-sm text-mute" aria-live="polite">{msg}</p>
      </aside>
    </div>
  );
}

/** Carreira completa (todos os clubes, em ordem), para conferir as casas "Jogou no…". */
function Career({ p }: { p: Player }) {
  const yy = (n?: number) => (n ? String(n).slice(-2) : '');
  const stints = p.clubs.filter((c, i) => i === 0 || c.clubId !== p.clubs[i - 1].clubId);
  return (
    <div className="w-full text-left">
      <p className="text-[11px] font-bold uppercase text-mute">Clubes ({new Set(p.clubs.map((c) => c.clubId)).size})</p>
      <ol className="mt-1 flex max-h-40 flex-wrap gap-1 overflow-y-auto">
        {stints.map((c, i) => (
          <li key={i} className="rounded bg-panel2 px-1.5 py-0.5 text-[11px] leading-tight">
            <b>{c.club}</b>
            {c.from ? <span className="text-mute"> {yy(c.from)}{c.to && c.to !== c.from ? `–${yy(c.to)}` : c.to ? '' : '–'}</span> : null}
          </li>
        ))}
      </ol>
      {p.national?.team && (
        <p className="mt-1 text-[11px] text-mute">
          Seleção: <b className="text-ink">{p.nationality}</b>
          {p.national.apps ? ` · ${p.national.apps} jogos` : ''}
        </p>
      )}
      {p.awards.length > 0 && (
        <p className="mt-1 text-[11px] text-mute">
          Prêmios: <span className="text-ink">{p.awards.join(' · ')}</span>
        </p>
      )}
    </div>
  );
}
