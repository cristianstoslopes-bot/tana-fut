'use client';

import { useEffect, useMemo, useState } from 'react';
import type { GameProps } from './types';
import { lettersOnly } from '@/lib/text';
import { pick } from '@/lib/rng';
import { POS_LABEL } from '@/lib/data';

const MAX = 6;
type Mark = 'g' | 'y' | 'x';

function grade(guess: string, target: string): Mark[] {
  const res: Mark[] = Array(target.length).fill('x');
  const left: Record<string, number> = {};
  for (let i = 0; i < target.length; i++) {
    if (guess[i] === target[i]) res[i] = 'g';
    else left[target[i]] = (left[target[i]] || 0) + 1;
  }
  for (let i = 0; i < target.length; i++) {
    if (res[i] !== 'g' && left[guess[i]]) {
      res[i] = 'y';
      left[guess[i]]--;
    }
  }
  return res;
}

const KB = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

export default function Craquele({ db, rng, onFinish }: GameProps) {
  const target = useMemo(() => {
    const pool = db.famous.slice(0, 500).filter((p) => {
      const last = lettersOnly(p.name.split(' ').pop() || '');
      return last.length >= 4 && last.length <= 8;
    });
    const p = pick(pool, rng);
    return { p, word: lettersOnly(p.name.split(' ').pop()!) };
  }, [db, rng]);
  const [rows, setRows] = useState<string[]>([]);
  const [cur, setCur] = useState('');
  const [msg, setMsg] = useState('');
  const [over, setOver] = useState(false);
  const L = target.word.length;

  const keyState = useMemo(() => {
    const m: Record<string, Mark> = {};
    rows.forEach((r) =>
      grade(r, target.word).forEach((g, i) => {
        const rank = { x: 0, y: 1, g: 2 };
        const c = r[i];
        if (!m[c] || rank[g] > rank[m[c]]) m[c] = g;
      }),
    );
    return m;
  }, [rows, target.word]);

  const submit = () => {
    if (over) return;
    if (cur.length !== L) {
      setMsg(`O nome tem ${L} letras.`);
      return;
    }
    const nr = [...rows, cur];
    setRows(nr);
    setCur('');
    setMsg('');
    if (cur === target.word || nr.length >= MAX) {
      setOver(true);
      const won = cur === target.word;
      const score = won ? 100 + (MAX - nr.length) * 40 : 0;
      setTimeout(
        () =>
          onFinish({
            score,
            correct: won ? 1 : 0,
            total: 1,
            won,
            summary: won ? `Acertou ${target.p.name} em ${nr.length} tentativa(s)!` : `Era ${target.p.name} (${target.word.toUpperCase()}).`,
            lines: nr.map((r) => grade(r, target.word).map((g) => (g === 'g' ? '🟩' : g === 'y' ? '🟨' : '⬛')).join('') + '  ' + r.toUpperCase()),
          }),
        1200,
      );
    }
  };

  const press = (k: string) => {
    if (over) return;
    if (k === 'enter') submit();
    else if (k === 'back') setCur((c) => c.slice(0, -1));
    else if (/^[a-z]$/.test(k) && cur.length < L) setCur((c) => c + k);
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') press('enter');
      else if (e.key === 'Backspace') press('back');
      else press(lettersOnly(e.key));
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const color = (m?: Mark) => (m === 'g' ? 'bg-neon text-[#04140b] border-neon' : m === 'y' ? 'bg-gold text-[#1d1503] border-gold' : m === 'x' ? 'bg-[#1a2620] text-dim border-[#1a2620]' : 'bg-panel2 border-line');

  return (
    <div className="mx-auto max-w-md space-y-4">
      <p className="text-center text-mute">Sobrenome de um jogador · {L} letras</p>
      {rows.length >= 3 && !over && (
        <p className="card px-4 py-2 text-center text-sm">
          Pista: {POS_LABEL[target.p.pos]} · {target.p.nationality}
          {rows.length >= 5 && target.p.club ? ` · ${target.p.club}` : ''}
        </p>
      )}
      <div className="grid gap-1.5" aria-live="polite">
        {Array.from({ length: MAX }, (_, r) => {
          const word = rows[r] ?? (r === rows.length ? cur : '');
          const marks = rows[r] ? grade(rows[r], target.word) : [];
          return (
            <div key={r} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${L}, minmax(0,1fr))` }}>
              {Array.from({ length: L }, (_, c) => (
                <div key={c} className={`h-display grid aspect-square place-items-center rounded-lg border-2 text-3xl ${color(marks[c])} ${marks[c] ? 'anim-pop' : ''}`} style={{ animationDelay: c * 60 + 'ms' }}>
                  {word[c]?.toUpperCase() ?? ''}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {msg && <p className="text-center text-sm text-gold">{msg}</p>}
      <div className="space-y-1.5">
        {KB.map((row, i) => (
          <div key={row} className="flex justify-center gap-1">
            {i === 2 && <button className="btn h-12 px-2 text-xs" onClick={() => press('enter')}>ENVIAR</button>}
            {row.split('').map((k) => (
              <button key={k} className={`h-12 w-[9%] max-w-10 rounded-lg border font-extrabold uppercase ${color(keyState[k])}`} onClick={() => press(k)}>
                {k}
              </button>
            ))}
            {i === 2 && <button className="btn h-12 px-2 text-xs" aria-label="Apagar" onClick={() => press('back')}>⌫</button>}
          </div>
        ))}
      </div>
    </div>
  );
}
