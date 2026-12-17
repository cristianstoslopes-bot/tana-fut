'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { pick } from '@/lib/rng';
import PlayerPhoto from '../PlayerPhoto';
import { TimerBar, useCountdown } from '../kit';

type Phase = 'setup' | 'reveal' | 'talk' | 'vote' | 'end';

export default function Impostor({ db, rng, onFinish }: GameProps) {
  const secret = useMemo(() => pick(db.famous.slice(0, 150), rng), [db, rng]);
  const [n, setN] = useState(4);
  const [imp, setImp] = useState(0);
  const [phase, setPhase] = useState<Phase>('setup');
  const [k, setK] = useState(0);
  const [showing, setShowing] = useState(false);
  const [voted, setVoted] = useState<number | null>(null);
  const left = useCountdown(180, phase === 'talk', () => setPhase('vote'), phase);

  if (phase === 'setup')
    return (
      <div className="card mx-auto max-w-md space-y-4 p-6">
        <p className="text-mute">Jogo de grupo no mesmo celular. Todos recebem o mesmo jogador secreto, menos o impostor, que não sabe quem é. Cada um fala uma pista sobre o jogador sem entregar o nome. O impostor tenta disfarçar.</p>
        <label className="block text-sm font-bold">Quantas pessoas? <span className="text-neon">{n}</span>
          <input type="range" min={3} max={10} value={n} onChange={(e) => setN(Number(e.target.value))} className="mt-2 w-full accent-[#22e57a]" />
        </label>
        <button className="btn-neon w-full" onClick={() => { setImp(Math.floor(rng() * n)); setPhase('reveal'); }}>Distribuir papéis</button>
      </div>
    );
  if (phase === 'reveal')
    return (
      <div className="card mx-auto max-w-md space-y-4 p-6 text-center">
        <p className="h-display text-4xl">Pessoa {k + 1} de {n}</p>
        {!showing ? (
          <>
            <p className="text-mute">Passe o celular para a pessoa {k + 1}. Só ela pode ver.</p>
            <button className="btn-gold w-full" onClick={() => setShowing(true)}>Ver meu papel</button>
          </>
        ) : (
          <>
            {k === imp ? <p className="h-display text-6xl text-bad">Você é o impostor</p> : (<div className="flex flex-col items-center gap-2"><PlayerPhoto p={secret} size={140} /><p className="h-display text-4xl text-neon">{secret.name}</p></div>)}
            <button className="btn-neon w-full" onClick={() => { setShowing(false); if (k + 1 >= n) setPhase('talk'); else setK(k + 1); }}>{k + 1 >= n ? 'Todo mundo viu: começar' : 'Esconder e passar'}</button>
          </>
        )}
      </div>
    );
  if (phase === 'talk')
    return (
      <div className="card mx-auto max-w-md space-y-4 p-6 text-center">
        <p className="h-display text-6xl text-neon">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>
        <TimerBar left={left} total={180} />
        <p className="text-mute">Em roda, cada pessoa dá uma pista sobre o jogador (clube, posição, época…). Depois discutam quem é o impostor.</p>
        <button className="btn-gold w-full" onClick={() => setPhase('vote')}>Ir para a votação</button>
      </div>
    );
  if (phase === 'vote')
    return (
      <div className="card mx-auto max-w-md space-y-4 p-6 text-center">
        <p className="h-display text-4xl">Quem é o impostor?</p>
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: n }, (_, i) => <button key={i} className="btn" onClick={() => { setVoted(i); setPhase('end'); }}>Pessoa {i + 1}</button>)}
        </div>
      </div>
    );
  const caught = voted === imp;
  return (
    <div className="card mx-auto max-w-md space-y-4 p-6 text-center">
      <p className={`h-display text-5xl ${caught ? 'text-neon' : 'text-bad'}`}>{caught ? 'Impostor pego!' : 'O impostor escapou!'}</p>
      <p>O impostor era a <b>pessoa {imp + 1}</b>. O jogador era <b>{secret.name}</b>.</p>
      <PlayerPhoto p={secret} size={120} className="mx-auto" />
      <button className="btn-neon w-full" onClick={() => onFinish({ score: caught ? 100 : 50, correct: caught ? 1 : 0, total: 1, won: caught, summary: `${caught ? 'O grupo pegou' : 'O grupo não pegou'} o impostor (pessoa ${imp + 1}). Jogador secreto: ${secret.name}.` })}>Encerrar rodada</button>
    </div>
  );
}
