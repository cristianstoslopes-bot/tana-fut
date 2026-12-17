'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { sample } from '@/lib/rng';
import { POS_LABEL } from '@/lib/data';
import { awardLabels } from '@/lib/criteria';
import type { Player } from '@/lib/types';
import PlayerSearch from '../PlayerSearch';
import PlayerPhoto from '../PlayerPhoto';
import { Feedback, HUD, TimerBar, useCountdown } from '../kit';

const N = 5, EVERY = 8;

function clues(p: Player): [string, string][] {
  const clubs = [...new Set(p.clubs.map((c) => c.club))];
  return [
    ['Posição', POS_LABEL[p.pos]],
    ['Década de nascimento', p.birth ? `Anos ${p.birth.slice(2, 3)}0 (${p.birth.slice(0, 3)}0s)` : 'Desconhecida'],
    ['Altura', p.height ? `${p.height} cm` : 'Não informada'],
    ['Prêmios', awardLabels(p).join(', ') || 'Sem grandes prêmios individuais registrados'],
    ['Seleção', p.nationality],
    ['Clubes', clubs.length > 1 ? clubs.slice(0, -1).join(' → ') + ' → …' : 'Clube único'],
    [p.active ? 'Clube atual' : 'Último clube', p.club ?? '—'],
    ['Iniciais', p.name.split(/\s+/).map((w) => w[0] + '.').join(' ')],
  ];
}

export default function QuemSouEu({ db, rng, onFinish }: GameProps) {
  const targets = useMemo(() => sample(db.famous.slice(0, 250), N, rng), [db, rng]);
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(1);
  const [wrong, setWrong] = useState<string[]>([]);
  const [done, setDone] = useState<null | { ok: boolean; pts: number; why: string }>(null);
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  const [warn, setWarn] = useState('');
  const t = targets[i];
  const cl = clues(t);
  const total = EVERY * cl.length;
  const left = useCountdown(total, !done, () => finishTurn(false, 'Tempo esgotado.'), i);
  const elapsed = total - left;
  const shown = Math.max(open, Math.min(cl.length, 1 + Math.floor(elapsed / EVERY)));

  function finishTurn(ok: boolean, why: string, used = shown) {
    if (done) return;
    const pts = ok ? Math.max(16, 100 - (used - 1) * 12) : 0;
    setDone({ ok, pts, why });
    setScore((s) => s + pts);
    if (ok) setHits((h) => h + 1);
    setLog((l) => [...l, `${t.name}: ${ok ? '+' + pts : why}`]);
  }
  const guess = (p: Player | null, raw: string) => {
    if (done) return;
    if (!p) return setWarn(`Não encontrei "${raw}". Use uma sugestão.`);
    setWarn('');
    if (p.id === t.id) return finishTurn(true, '');
    const w = [...wrong, p.name];
    setWrong(w);
    setOpen(Math.min(cl.length, shown + 1));
    if (w.length >= 3) finishTurn(false, 'Três erros.');
  };
  const next = () => {
    if (i + 1 >= targets.length) return onFinish({ score, correct: hits, total: targets.length, won: hits >= 3, summary: `Você descobriu ${hits} de ${targets.length} craques.`, lines: log });
    setI(i + 1);
    setOpen(1);
    setWrong([]);
    setDone(null);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <HUD items={[{ label: 'Craque', value: `${i + 1}/${targets.length}` }, { label: 'Pontos', value: score, tone: 'gold' }, { label: 'Vale agora', value: done ? '—' : Math.max(16, 100 - (shown - 1) * 12) }]} />
      <TimerBar left={left} total={total} />
      <ul className="grid gap-2">
        {cl.map(([k, v], n) => (
          <li key={k} className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${n < shown || done ? 'anim-rise border-line bg-panel' : 'border-dashed border-line opacity-40'}`}>
            <span className="h-display w-6 text-2xl text-gold">{n + 1}</span>
            <span>
              <span className="block text-xs font-bold text-mute">{k}</span>
              <b>{n < shown || done ? v : 'Pista bloqueada'}</b>
            </span>
          </li>
        ))}
      </ul>
      {wrong.length > 0 && <div className="flex flex-wrap gap-2">{wrong.map((w) => <span key={w} className="chip text-red-300 line-through">{w}</span>)}</div>}
      {!done ? (
        <>
          <PlayerSearch db={db} onSubmit={guess} resetKey={`${i}-${wrong.length}`} />
          {warn && <p className="text-sm text-gold">{warn}</p>}
          <div className="flex gap-2">
            <button className="btn-ghost" disabled={shown >= cl.length} onClick={() => setOpen(Math.min(cl.length, shown + 1))}>Abrir pista (−12)</button>
            <button className="btn-ghost text-red-300" onClick={() => finishTurn(false, 'Passou.')}>Passar</button>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <Feedback ok={done.ok}><span className="flex items-center gap-3"><PlayerPhoto p={t} size={56} />{done.ok ? `É ${t.name}! +${done.pts}` : `${done.why} Era ${t.name}.`}</span></Feedback>
          <button className="btn-neon w-full" onClick={next}>{i + 1 >= targets.length ? 'Ver resultado' : 'Próximo craque'}</button>
        </div>
      )}
    </div>
  );
}
