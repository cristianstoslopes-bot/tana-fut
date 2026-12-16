'use client';

import { useMemo } from 'react';
import type { GameProps } from './types';
import MCQGame from './MCQGame';
import { questionSet, triviaQuestion, type MCQ, GENERATORS } from '@/lib/questions';
import { pick, sample, shuffle } from '@/lib/rng';

export function QuizJogador({ db, rng, onFinish }: GameProps) {
  const qs = useMemo(() => questionSet(db, 10, rng, { trivia: 0 }), [db, rng]);
  return <MCQGame questions={qs} opts={{ time: 15, base: 50, speedBonus: 50 }} onFinish={onFinish} />;
}

export function Trivia({ rng, onFinish }: GameProps) {
  const qs = useMemo(() => {
    const seen = new Set<string>();
    const out: MCQ[] = [];
    for (let k = 0; out.length < 10 && k < 200; k++) {
      const q = triviaQuestion(rng, undefined, seen);
      if (!seen.has(q.q)) {
        seen.add(q.q);
        out.push(q);
      }
    }
    return out;
  }, [rng]);
  return <MCQGame questions={qs} opts={{ time: 20, base: 60, speedBonus: 40 }} onFinish={onFinish} />;
}

export function ConhecimentoGeral({ db, rng, onFinish }: GameProps) {
  const qs = useMemo(() => questionSet(db, 10, rng, { trivia: 0.5, ladder: true }), [db, rng]);
  return <MCQGame questions={qs} opts={{ time: 20, base: (i) => 50 + i * 25, lives: 3, finishBonus: 300, label: 'Degrau' }} onFinish={onFinish} />;
}

export function QueSelecao({ db, rng, onFinish }: GameProps) {
  const qs = useMemo(() => {
    const out: MCQ[] = [];
    const used = new Set<string>();
    for (let k = 0; out.length < 12 && k < 400; k++) {
      const p = pick(db.famous.slice(0, 1000).filter((x) => x.photo), rng);
      if (!p || used.has(p.id)) continue;
      const q = GENERATORS.selecao(db, rng, p);
      if (q) {
        used.add(p.id);
        out.push({ ...q, id: p.id });
      }
    }
    return out;
  }, [db, rng]);
  return <MCQGame questions={qs} opts={{ time: 10, base: 40, speedBonus: 40, bigPhoto: true, label: 'Jogador' }} onFinish={onFinish} />;
}

export function Mercado({ db, rng, onFinish }: GameProps) {
  const qs = useMemo(() => questionSet(db, 10, rng, { trivia: 0, kinds: ['transferenciaPara', 'transferenciaDe', 'jaJogou'] }), [db, rng]);
  return <MCQGame questions={qs} opts={{ time: 15, base: 60, speedBonus: 40 }} onFinish={onFinish} />;
}

export function QuemENaFoto({ db, rng, onFinish }: GameProps) {
  const qs = useMemo(() => {
    const pool = db.famous.slice(0, 600).filter((p) => p.photo);
    return sample(pool, 10, rng).map((p): MCQ => {
      const others = shuffle(pool.filter((x) => x.id !== p.id && x.pos === p.pos), rng).slice(0, 3).map((x) => x.name);
      return { id: p.id, q: 'Quem é este jogador?', options: shuffle([p.name, ...others], rng), answer: p.name, photo: p.id, level: 2, explain: `${p.name} · ${p.nationality} · ${p.club ?? ''}` };
    });
  }, [db, rng]);
  return <MCQGame questions={qs} opts={{ time: 12, base: 30, speedBonus: 70, blurPhoto: true, bigPhoto: true, label: 'Foto' }} onFinish={onFinish} />;
}
