'use client';

import { useState } from 'react';
import type { GameProps } from './types';
import type { MCQ } from '@/lib/questions';
import PlayerPhoto from '../PlayerPhoto';
import { HUD, TimerBar, useCountdown } from '../kit';
import { useDB } from '@/lib/data';

export interface MCQOptions {
  time: number;
  base: number | ((i: number) => number);
  speedBonus?: number; // pontos extras máximos por velocidade
  lives?: number; // se definido, erros custam vidas
  finishBonus?: number;
  blurPhoto?: boolean; // foto começa desfocada e clareia com o tempo
  bigPhoto?: boolean;
  renderExtra?: (q: MCQ, revealed: boolean) => React.ReactNode;
  label?: string;
}

export default function MCQGame({ questions, opts, onFinish }: { questions: MCQ[]; opts: MCQOptions; onFinish: GameProps['onFinish'] }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lives, setLives] = useState(opts.lives ?? 0);
  const [log, setLog] = useState<string[]>([]);
  const [gained, setGained] = useState(0);
  const q = questions[i];
  const left = useCountdown(opts.time, picked === null && !!q, () => choose('__tempo__'), i);
  const base = typeof opts.base === 'function' ? opts.base(i) : opts.base;

  function choose(o: string) {
    if (picked !== null || !q) return;
    setPicked(o);
    const ok = o === q.answer;
    let pts = 0;
    if (ok) {
      const ns = streak + 1;
      pts = Math.round(base + (opts.speedBonus ?? 0) * (left / opts.time) * (1 + Math.min(ns - 1, 4) * 0.1));
      setStreak(ns);
      setHits((h) => h + 1);
    } else {
      setStreak(0);
      if (opts.lives !== undefined) setLives((l) => l - 1);
    }
    setGained(pts);
    setScore((s) => s + pts);
    setLog((l) => [...l, `${ok ? '✔' : '✘'} ${q.q} → ${q.answer}`]);
  }

  function next() {
    const out = opts.lives !== undefined && lives <= 0;
    if (i + 1 >= questions.length || out) {
      const all = i + 1 >= questions.length && !out;
      const bonus = all && opts.finishBonus ? opts.finishBonus : 0;
      onFinish({
        score: score + bonus,
        correct: hits,
        total: out ? i + 1 : questions.length,
        won: hits >= Math.ceil(questions.length * 0.6),
        summary: out ? `Suas vidas acabaram na pergunta ${i + 1}.` : `Você acertou ${hits} de ${questions.length}${bonus ? ` e ganhou bônus de ${bonus}` : ''}.`,
        lines: log,
      });
      return;
    }
    setI(i + 1);
    setPicked(null);
    setGained(0);
  }

  if (!q) return <p className="card p-6">Sem perguntas disponíveis.</p>;
  const revealed = picked !== null;
  const blur = opts.blurPhoto && !revealed ? Math.round((left / opts.time) * 22) : 0;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <HUD
        items={[
          { label: opts.label ?? 'Pergunta', value: `${i + 1}/${questions.length}` },
          { label: 'Pontos', value: score, tone: 'gold' },
          opts.lives !== undefined ? { label: 'Vidas', value: '♥'.repeat(Math.max(0, lives)) || '0', tone: 'bad' } : { label: 'Sequência', value: streak },
        ]}
      />
      <TimerBar left={left} total={opts.time} />
      <div className="card anim-rise space-y-4 p-5" key={i}>
        {q.photo && (
          <div className="flex justify-center">
            <PlayerPhotoById id={q.photo} size={opts.bigPhoto ? 220 : 120} blur={blur} />
          </div>
        )}
        {opts.renderExtra?.(q, revealed)}
        <h2 className="text-center text-xl font-extrabold leading-snug sm:text-2xl">{q.q}</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {q.options.map((o) => {
            const cls = revealed ? (o === q.answer ? 'opt opt-ok' : o === picked ? 'opt opt-bad' : 'opt opacity-60') : 'opt';
            return (
              <button key={o} className={cls} disabled={revealed} onClick={() => choose(o)}>
                <span>{o}</span>
                {revealed && o === q.answer && <span aria-hidden>✓</span>}
              </button>
            );
          })}
        </div>
        {revealed && (
          <div className="anim-rise space-y-3">
            <p className={`text-center font-bold ${picked === q.answer ? 'text-neon' : 'text-red-300'}`}>
              {picked === q.answer ? `Certo! +${gained}` : picked === '__tempo__' ? 'Tempo esgotado!' : 'Errou!'}
            </p>
            {q.explain && <p className="text-center text-sm text-mute">{q.explain}</p>}
            <button className="btn-neon w-full" onClick={next} autoFocus>
              {i + 1 >= questions.length || (opts.lives !== undefined && lives <= 0) ? 'Ver resultado' : 'Próxima'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function PlayerPhotoById({ id, size, blur }: { id: string; size: number; blur: number }) {
  const { db } = useDB();
  const p = db?.byId.get(id);
  return p ? <PlayerPhoto p={p} size={size} blur={blur} rounded="rounded-2xl" /> : null;
}
