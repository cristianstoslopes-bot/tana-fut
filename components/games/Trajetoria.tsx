'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { sample } from '@/lib/rng';
import { POS_LABEL } from '@/lib/data';
import type { Player } from '@/lib/types';
import PlayerSearch from '../PlayerSearch';
import PlayerPhoto from '../PlayerPhoto';
import { Feedback, HUD } from '../kit';

const N = 5;

export default function Trajetoria({ db, rng, onFinish }: GameProps) {
  const targets = useMemo(() => sample(db.famous.slice(0, 600).filter((p) => p.clubs.length >= 3 && new Set(p.clubs.map((c) => c.clubId)).size >= 3), N, rng), [db, rng]);
  const [i, setI] = useState(0);
  const [miss, setMiss] = useState<string[]>([]);
  const [done, setDone] = useState<null | { ok: boolean; pts: number }>(null);
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  const [warn, setWarn] = useState('');
  const t = targets[i];
  const hints = [`Posição: ${POS_LABEL[t.pos]}`, `Seleção: ${t.nationality}`, `Nascimento: ${t.birth?.slice(0, 4) ?? '—'}`, `Iniciais: ${t.name.split(' ').map((w) => w[0]).join('.')}.`];

  const guess = (p: Player | null, raw: string) => {
    if (done) return;
    if (!p) return setWarn(`Não encontrei "${raw}". Escolha uma sugestão.`);
    setWarn('');
    if (p.id === t.id) {
      const pts = Math.max(20, 100 - miss.length * 20);
      setScore((s) => s + pts);
      setHits((h) => h + 1);
      setDone({ ok: true, pts });
      setLog((l) => [...l, `${t.name}: +${pts}`]);
    } else {
      const m = [...miss, p.name];
      setMiss(m);
      if (m.length >= 5) {
        setDone({ ok: false, pts: 0 });
        setLog((l) => [...l, `${t.name}: errou`]);
      }
    }
  };
  const next = () => {
    if (i + 1 >= targets.length) onFinish({ score, correct: hits, total: targets.length, won: hits >= 3, summary: `Você reconheceu ${hits} de ${targets.length} trajetórias.`, lines: log });
    else {
      setI(i + 1);
      setMiss([]);
      setDone(null);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <HUD items={[{ label: 'Jogador', value: `${i + 1}/${targets.length}` }, { label: 'Pontos', value: score, tone: 'gold' }, { label: 'Chutes', value: `${miss.length}/5`, tone: 'bad' }]} />
      <ol className="card space-y-2 p-4">
        {t.clubs.map((c, k) => (
          <li key={k} className="anim-rise flex items-center gap-3 rounded-xl bg-turf px-3 py-2.5" style={{ animationDelay: k * 70 + 'ms' }}>
            <span className="h-display w-24 shrink-0 text-xl text-gold">{c.from ?? '?'}{c.to ? `–${String(c.to).slice(2)}` : c.from ? '–' : ''}</span>
            <b className="flex-1">{c.club}</b>
            {c.apps !== undefined && <span className="text-xs text-mute">{c.apps} j · {c.goals ?? 0} g</span>}
          </li>
        ))}
      </ol>
      {miss.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {hints.slice(0, miss.length).map((h) => <span key={h} className="chip border-gold text-gold">{h}</span>)}
          {miss.map((m) => <span key={m} className="chip text-red-300 line-through">{m}</span>)}
        </div>
      )}
      {!done ? (
        <>
          <PlayerSearch db={db} onSubmit={guess} resetKey={`${i}-${miss.length}`} />
          {warn && <p className="text-sm text-gold">{warn}</p>}
        </>
      ) : (
        <div className="space-y-3">
          <Feedback ok={done.ok}>
            <span className="flex items-center gap-3"><PlayerPhoto p={t} size={56} />{done.ok ? `É ${t.name}! +${done.pts} pontos.` : `Era ${t.name}.`}</span>
          </Feedback>
          <button className="btn-neon w-full" onClick={next}>{i + 1 >= targets.length ? 'Ver resultado' : 'Próximo jogador'}</button>
        </div>
      )}
    </div>
  );
}
