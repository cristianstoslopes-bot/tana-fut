'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { sample, shuffle } from '@/lib/rng';
import type { Club } from '@/lib/types';
import { HUD } from '../kit';

const N = 8;

export default function ClubeMisterioso({ db, rng, onFinish }: GameProps) {
  const rounds = useMemo(() => {
    const pool = db.clubs.filter((c) => c.players.length >= 10);
    return sample(pool, N, rng).map((c) => {
      const sameCountry = pool.filter((x) => x.id !== c.id && x.country && x.country === c.country);
      const others = shuffle([...shuffle(sameCountry, rng).slice(0, 2), ...shuffle(pool.filter((x) => x.id !== c.id), rng)], rng);
      const opts = [...new Set([c.name, ...others.map((o) => o.name)])].slice(0, 4);
      return { c, options: shuffle(opts, rng) };
    });
  }, [db, rng]);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(1);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  const r = rounds[i];
  const stars = useMemo(() => r.c.players.map((id) => db.byId.get(id)!).filter(Boolean).sort((a, b) => b.fame - a.fame).slice(0, 3).map((p) => p.name), [r, db]);
  const clues = cluesFor(r.c, stars);
  const pts = Math.max(20, 100 - (shown - 1) * 20);

  const choose = (o: string) => {
    if (picked) return;
    setPicked(o);
    const ok = o === r.c.name;
    if (ok) {
      setScore((s) => s + pts);
      setHits((h) => h + 1);
    }
    setLog((l) => [...l, `${ok ? '✔' : '✘'} ${r.c.name}`]);
  };
  const next = () => {
    if (i + 1 >= rounds.length) return onFinish({ score, correct: hits, total: rounds.length, won: hits >= 5, summary: `Você reconheceu ${hits} de ${rounds.length} clubes.`, lines: log });
    setI(i + 1);
    setShown(1);
    setPicked(null);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <HUD items={[{ label: 'Clube', value: `${i + 1}/${rounds.length}` }, { label: 'Pontos', value: score, tone: 'gold' }, { label: 'Vale', value: picked ? '—' : pts }]} />
      <div className="card space-y-3 p-5">
        <div className="flex justify-center">
          {r.c.crest ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={r.c.crest} alt="Escudo do clube misterioso" className="h-32 w-32 object-contain" style={{ filter: picked ? 'none' : `blur(${Math.max(0, 10 - shown * 3)}px) grayscale(${shown < 3 ? 1 : 0})` }} />
          ) : (
            <div className="grid h-32 w-32 place-items-center rounded-full border-2 border-dashed border-line text-5xl text-dim">?</div>
          )}
        </div>
        <ul className="grid gap-2">
          {clues.slice(0, picked ? clues.length : shown).map(([k, v]) => (
            <li key={k} className="anim-rise rounded-lg bg-turf px-3 py-2 text-sm"><b className="text-mute">{k}:</b> {v}</li>
          ))}
        </ul>
        {!picked && shown < clues.length && <button className="btn-ghost w-full" onClick={() => setShown(shown + 1)}>Mais uma pista (−20)</button>}
        <div className="grid gap-2 sm:grid-cols-2">
          {r.options.map((o) => (
            <button key={o} disabled={!!picked} onClick={() => choose(o)} className={picked ? (o === r.c.name ? 'opt opt-ok' : o === picked ? 'opt opt-bad' : 'opt opacity-60') : 'opt'}>{o}</button>
          ))}
        </div>
        {picked && <button className="btn-neon w-full" onClick={next}>{i + 1 >= rounds.length ? 'Ver resultado' : 'Próximo clube'}</button>}
      </div>
      {r.c.credit && <p className="text-center text-xs text-dim">Escudo: {r.c.credit.author} · {r.c.credit.license}</p>}
    </div>
  );
}

function cluesFor(c: Club, stars: string[]): [string, string][] {
  const out: [string, string][] = [];
  if (c.country) out.push(['País', c.country]);
  if (c.league) out.push(['Liga', c.league]);
  if (c.founded) out.push(['Fundação', String(c.founded)]);
  if (c.stadium) out.push(['Estádio', c.stadium]);
  out.push(['Jogadores que passaram por lá', stars.join(', ')]);
  if (out.length < 3) out.unshift(['Jogadores no banco TANA FUT', String(c.players.length)]);
  return out;
}
