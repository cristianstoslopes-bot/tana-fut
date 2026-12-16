'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { allCriteria, candidates, rarityPoints, type Criterion } from '@/lib/criteria';
import { shuffle } from '@/lib/rng';
import PlayerSearch from '../PlayerSearch';
import PlayerPhoto from '../PlayerPhoto';
import { Feedback, HUD } from '../kit';
import type { Player } from '@/lib/types';

const ROUNDS = 5;

export default function Raridade({ db, rng, onFinish }: GameProps) {
  const rounds = useMemo(() => {
    const pool = allCriteria(db, 10);
    const out: { a: Criterion; b: Criterion; answers: Player[] }[] = [];
    for (const a of shuffle(pool.filter((c) => c.type === 'clube'), rng)) {
      for (const b of shuffle(pool.filter((c) => c.type !== 'clube'), rng)) {
        const answers = candidates(db, a, b);
        if (answers.length >= 6 && answers.length <= 60 && !out.some((o) => o.a.key === a.key || o.b.key === b.key)) {
          out.push({ a, b, answers });
          break;
        }
      }
      if (out.length === ROUNDS) break;
    }
    return out;
  }, [db, rng]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  const [fb, setFb] = useState<{ ok: boolean; text: string; p?: Player } | null>(null);
  const r = rounds[i];

  const answer = (p: Player | null, raw: string) => {
    if (!r || fb) return;
    if (!p) {
      setFb({ ok: false, text: `Não encontrei "${raw}" no banco. Tente de novo.` });
      setTimeout(() => setFb(null), 1600);
      return;
    }
    const ok = r.answers.some((x) => x.id === p.id);
    const pts = ok ? rarityPoints(p, r.answers) : 0;
    setScore((s) => s + pts);
    if (ok) setHits((h) => h + 1);
    const rare = [...r.answers].sort((a, b) => a.fame - b.fame).slice(0, 3).map((x) => x.name).join(', ');
    setLog((l) => [...l, `${r.b.label} + ${r.a.label}: ${p.name} → ${ok ? pts + ' pts' : 'errou'}`]);
    setFb({ ok, p, text: ok ? `${p.name} vale ${pts} pontos (${r.answers.length} respostas possíveis). Algumas mais raras: ${rare}.` : `${p.name} não cumpre as duas condições. Exemplos certos: ${rare}.` });
  };

  const next = () => {
    setFb(null);
    if (i + 1 >= rounds.length) onFinish({ score, correct: hits, total: rounds.length, won: score >= 250, summary: `Você somou ${score} de ${rounds.length * 100} pontos possíveis em respostas raras.`, lines: log });
    else setI(i + 1);
  };

  if (!r) return <p className="card p-6">Não foi possível montar as categorias.</p>;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <HUD items={[{ label: 'Rodada', value: `${i + 1}/${rounds.length}` }, { label: 'Pontos', value: score, tone: 'gold' }, { label: 'Respostas válidas', value: r.answers.length }]} />
      <div className="card p-6 text-center">
        <p className="text-sm font-bold text-mute">Diga um jogador que…</p>
        <p className="h-display mt-2 text-4xl sm:text-5xl">
          <span className="text-neon">{r.b.small.toLowerCase()} {r.b.label}</span> <span className="text-dim">e</span> <span className="text-gold">{r.a.small.toLowerCase()} {r.a.label}</span>
        </p>
      </div>
      {!fb?.p && <PlayerSearch db={db} onSubmit={answer} resetKey={i} />}
      {fb && (
        <div className="space-y-3">
          <Feedback ok={fb.ok}>
            <span className="flex items-center gap-3">{fb.p && <PlayerPhoto p={fb.p} size={48} />}{fb.text}</span>
          </Feedback>
          {fb.p && <button className="btn-neon w-full" onClick={next}>{i + 1 >= rounds.length ? 'Ver resultado' : 'Próxima categoria'}</button>}
        </div>
      )}
    </div>
  );
}
