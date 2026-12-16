'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { allCriteria } from '@/lib/criteria';
import { sample, shuffle } from '@/lib/rng';
import PlayerPhoto from '../PlayerPhoto';
import { HUD } from '../kit';

const ROUNDS = 3;

export default function CampoMinado({ db, rng, onFinish }: GameProps) {
  const rounds = useMemo(() => {
    const pool = shuffle(allCriteria(db, 14).filter((c) => c.type === 'clube' || c.type === 'selecao' || c.type === 'premio'), rng);
    const top = db.famous.slice(0, 1200);
    const out = [];
    for (const c of pool) {
      const safe = top.filter(c.test);
      if (safe.length < 10) continue;
      const mines = top.filter((p) => !c.test(p));
      const tiles = shuffle([...sample(safe, 10, rng).map((p) => ({ p, mine: false })), ...sample(mines, 6, rng).map((p) => ({ p, mine: true }))], rng);
      out.push({ c, tiles });
      if (out.length === ROUNDS) break;
    }
    return out;
  }, [db, rng]);
  const [i, setI] = useState(0);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [boom, setBoom] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  const r = rounds[i];
  const found = r ? [...open].filter((k) => !r.tiles[k].mine).length : 0;
  const over = boom !== null || found === 10;

  const click = (k: number) => {
    if (over || open.has(k)) return;
    const o = new Set(open).add(k);
    setOpen(o);
    if (r.tiles[k].mine) setBoom(k);
    else setScore((s) => s + 10 + ([...o].filter((x) => !r.tiles[x].mine).length === 10 ? 50 : 0));
  };
  const next = () => {
    const line = `${r.c.small} ${r.c.label}: ${found}/10${boom !== null ? ` · mina: ${r.tiles[boom].p.name}` : ' · campo limpo!'}`;
    const l = [...log, line];
    setLog(l);
    if (i + 1 >= rounds.length) return onFinish({ score, correct: l.filter((x) => x.includes('limpo')).length, total: rounds.length, won: score >= 250, summary: `Você somou ${score} pontos desviando das minas.`, lines: l });
    setI(i + 1); setOpen(new Set()); setBoom(null);
  };
  if (!r) return <p className="card p-6">Não foi possível montar o campo.</p>;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <HUD items={[{ label: 'Rodada', value: `${i + 1}/${rounds.length}` }, { label: 'Seguros', value: `${found}/10` }, { label: 'Pontos', value: score, tone: 'gold' }]} />
      <p className="card p-4 text-center font-bold">Clique só em quem <span className="text-neon">{r.c.type === 'clube' ? `jogou no ${r.c.label}` : r.c.type === 'selecao' ? `é da seleção ${r.c.label}` : `ganhou ${r.c.label}`}</span>. Há 6 minas escondidas.</p>
      <div className="grid grid-cols-4 gap-2">
        {r.tiles.map((t, k) => {
          const shown = open.has(k) || over;
          const cls = !shown ? 'border-line bg-panel hover:border-neon' : t.mine ? (k === boom ? 'border-bad bg-bad/30' : 'border-bad/50 bg-bad/10') : open.has(k) ? 'border-neon bg-neon/15' : 'border-neon/40 opacity-70';
          return (
            <button key={k} disabled={over || open.has(k)} onClick={() => click(k)} className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition ${cls}`}>
              <PlayerPhoto p={t.p} size={56} rounded="rounded-full" />
              <span className="line-clamp-2 text-[11px] font-bold leading-tight">{t.p.name}</span>
              {shown && <span className="text-xs">{t.mine ? '💣' : '✓'}</span>}
            </button>
          );
        })}
      </div>
      {over && <button className="btn-neon w-full" onClick={next}>{boom !== null ? 'Boom! ' : 'Campo limpo! '}{i + 1 >= rounds.length ? 'Ver resultado' : 'Próximo campo'}</button>}
    </div>
  );
}
