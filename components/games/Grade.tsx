'use client';

import { useState } from 'react';
import type { GameProps } from './types';
import { candidates, makeGrid, rarityPoints, type Criterion } from '@/lib/criteria';
import { choicesFor, type VelhaOpts } from '@/lib/velha';
import type { Player } from '@/lib/types';
import PlayerSearch from '../PlayerSearch';
import PlayerPhoto from '../PlayerPhoto';
import CriterionBadge from '../CriterionBadge';
import Shirt from '../Shirt';
import { useCountdown } from '../kit';

const TIME = 180;

function mmss(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Box2Box: encha a grade sozinho contra o relógio. `grid` e `mc` vêm das opções do Jogo da Velha. */
export default function Grade({ db, rng, onFinish, grid, mc, opts }: GameProps & { grid?: { rows: Criterion[]; cols: Criterion[] }; mc?: boolean; opts?: VelhaOpts }) {
  const [g] = useState(() => grid ?? makeGrid(db, rng, 3));
  const [cells, setCells] = useState<(Player | null)[]>(Array(9).fill(null));
  const [pts, setPts] = useState<number[]>(Array(9).fill(0));
  const [sel, setSel] = useState<number | null>(null);
  const [guesses, setGuesses] = useState(0);
  const [msg, setMsg] = useState('Clique numa casa e digite um jogador que cumpra a linha e a coluna.');
  const [over, setOver] = useState(false);
  // múltipla escolha: errou, a casa queima (senão bastaria tentar as 4)
  const [burnt, setBurnt] = useState<boolean[]>(Array(9).fill(false));

  const end = (c: (Player | null)[], p: number[], why: string, rem = 0) => {
    if (over) return;
    setOver(true);
    setSel(null);
    const n = c.filter(Boolean).length;
    const lines = c.map((x, i) => {
      const r = g.rows[Math.floor(i / 3)], col = g.cols[i % 3];
      if (x) return `${r.label} × ${col.label}: ${x.name} (+${p[i]})`;
      return `${r.label} × ${col.label}: vazio`;
    });
    setMsg(why);
    setTimeout(
      () =>
        onFinish({
          score: p.reduce((a, b) => a + b, 0) + (n === 9 ? 150 : 0) + (n === 9 ? rem : 0),
          correct: n,
          total: 9,
          won: n === 9,
          summary: n === 9 ? `Grade completa com ${mmss(rem)} sobrando!` : `${why} Você preencheu ${n} de 9 casas.`,
          lines,
        }),
      1400,
    );
  };

  const left = useCountdown(TIME, !over, () => end(cells, pts, 'Acabou o tempo.'), 'grade');

  const answer = (p: Player | null, raw: string) => {
    if (sel === null || over) return;
    if (!p) return setMsg(`Não encontrei "${raw}". Escolha uma das sugestões.`);
    if (cells.some((c) => c?.id === p.id)) return setMsg(`${p.name} já está na grade.`);
    const r = g.rows[Math.floor(sel / 3)], c = g.cols[sel % 3];
    setGuesses((x) => x + 1);
    if (r.test(p) && c.test(p)) {
      const nc = [...cells];
      nc[sel] = p;
      const np = [...pts];
      np[sel] = rarityPoints(p, candidates(db, r, c));
      setCells(nc);
      setPts(np);
      setMsg(`${p.name} serve! +${np[sel]} pela raridade.`);
      const next = nc.findIndex((x, i) => !x && !burnt[i]);
      setSel(next >= 0 ? next : null);
      if (nc.every(Boolean)) end(nc, np, 'Grade completa!', left);
      else if (nc.every((x, i) => x || burnt[i])) end(nc, np, 'Acabaram as casas.');
    } else {
      const fails = [r, c].filter((x) => !x.test(p)).map((x) => `${x.small.toLowerCase()} ${x.label}`);
      if (mc) {
        const nb = [...burnt];
        nb[sel] = true;
        setBurnt(nb);
        setMsg(`${p.name} não cumpre: ${fails.join(' e ')}. Essa casa queimou.`);
        const next = cells.findIndex((x, i) => !x && !nb[i]);
        setSel(next >= 0 ? next : null);
        if (cells.every((x, i) => x || nb[i])) end(cells, pts, 'Acabaram as casas.');
      } else setMsg(`${p.name} não cumpre: ${fails.join(' e ')}.`);
    }
  };

  const filled = cells.filter(Boolean).length;
  // múltipla escolha: 4 opções para a casa escolhida
  const [choices, setChoices] = useState<{ key: string; list: Player[] }>({ key: '', list: [] });
  const choiceKey = `${sel}-${filled}`;
  if (mc && sel !== null && !over && choices.key !== choiceKey) {
    setChoices({ key: choiceKey, list: choicesFor(db, g.rows[Math.floor(sel / 3)], g.cols[sel % 3], opts ?? { dif: 'normal', liga: 'todas', cats: ['equipes'] }, rng, cells.filter(Boolean).map((p) => p!.id)) });
  }
  const pct = Math.round((filled / 9) * 100);
  const stat = (v: React.ReactNode, l: string) => (
    <span className="border-r border-white/15 px-2 py-1 last:border-0">
      <b className="text-sm">{v}</b> <span className="text-[11px] uppercase">{l}</span>
    </span>
  );

  return (
    <div className="mx-auto max-w-xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`h-display rounded-lg px-3 py-1 text-2xl ${left <= 30 ? 'bg-bad text-white' : 'bg-neon text-[#04140b]'}`} role="timer" aria-label={`${left} segundos`}>
          {mmss(left)}
        </span>
        <span className="flex rounded-lg bg-[#3b2bd1] font-bold text-white">
          {stat(9, 'casas')}
          {stat(filled, 'cheias')}
          {stat(guesses, 'chutes')}
          {stat(pct + '%', '')}
        </span>
      </div>
      {!over && (
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            {mc ? (
              sel === null ? (
                <p className="rounded-xl border border-line p-3 text-sm text-mute">Clique numa casa para ver as 4 opções.</p>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  {choices.list.map((p) => (
                    <button key={p.id} className="flex items-center gap-2 rounded-xl border border-line bg-panel p-1.5 text-left text-sm font-bold hover:border-neon" onClick={() => answer(p, p.name)}>
                      <PlayerPhoto p={p} size={32} rounded="rounded-full" />
                      <span className="line-clamp-2 leading-tight">{p.name}</span>
                    </button>
                  ))}
                </div>
              )
            ) : (
              <PlayerSearch db={db} onSubmit={answer} disabled={sel === null} resetKey={`${sel}-${filled}`} placeholder={sel === null ? 'Clique numa casa primeiro' : 'Buscar jogador…'} />
            )}
          </div>
          <button className="btn rounded-xl bg-gold px-4 font-extrabold text-[#1a1300]" onClick={() => end(cells, pts, 'Você desistiu.')}>
            Desistir
          </button>
        </div>
      )}
      <div className="overflow-hidden rounded-2xl border-4 border-turf bg-[#1f7a3d]">
        <div className="grid grid-cols-4">
          <div className="grid place-items-center bg-[#3b2bd1] p-2 text-center">
            <span className="h-display text-lg leading-none text-white">
              BOX
              <br />
              <span className="text-neon">2 BOX</span>
            </span>
          </div>
          {g.cols.map((c) => (
            <div key={c.key} className="bg-[#1b6b35]">
              <CriterionBadge c={c} />
            </div>
          ))}
          {g.rows.map((r, ri) => (
            <div key={r.key} className="contents">
              <div className="bg-[#1b6b35]">
                <CriterionBadge c={r} />
              </div>
              {g.cols.map((c, ci) => {
                const i = ri * 3 + ci,
                  p = cells[i];
                const on = sel === i;
                return (
                  <button
                    key={c.key}
                    disabled={!!p || over || burnt[i]}
                    aria-label={p ? `${p.name}` : `Casa ${r.label} e ${c.label}`}
                    onClick={() => {
                      setSel(i);
                      setMsg(`${r.small} ${r.label} + ${c.small.toLowerCase()} ${c.label}`);
                    }}
                    className={`relative flex aspect-square flex-col items-center justify-center gap-1 border border-black/10 p-1 transition ${p ? 'bg-[#2fb35a]' : on ? 'bg-[#45c86d] ring-4 ring-inset ring-gold' : 'bg-[#2a9c4f] hover:bg-[#34ad5a]'}`}
                  >
                    {p ? (
                      <>
                        <PlayerPhoto p={p} size={56} rounded="rounded-full" className="ring-2 ring-white" />
                        <span className="line-clamp-2 text-[11px] font-extrabold uppercase leading-tight text-white drop-shadow">{p.name}</span>
                        <span className="absolute right-1 top-1 rounded bg-black/40 px-1 text-[10px] font-bold text-gold">+{pts[i]}</span>
                      </>
                    ) : burnt[i] ? (
                      <span className="h-display text-5xl text-bad" aria-label="Casa queimada">
                        ✗
                      </span>
                    ) : (
                      <>
                        <span className="relative opacity-40">
                          <Shirt size={58} colors={['#1d6f37']} />
                          <span className="absolute inset-0 grid place-items-center pb-1 text-2xl font-black text-white/70">+</span>
                        </span>
                        <span className="h-display text-[11px] uppercase text-white/45">Achar jogador</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="text-center text-sm text-mute" aria-live="polite">
        {msg}
      </p>
    </div>
  );
}
