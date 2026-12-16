'use client';

import { useState } from 'react';
import type { GameProps } from './types';
import { pick } from '@/lib/rng';
import { ageFrom } from '@/lib/text';
import { clubColors, type DB } from '@/lib/data';
import { flagSrc } from '@/lib/flags';
import type { Player } from '@/lib/types';
import PlayerSearch from '../PlayerSearch';
import PlayerPhoto from '../PlayerPhoto';
import Shirt from '../Shirt';

const TRIES = 8;
type Tone = 'ok' | 'near' | 'no';
const TONE: Record<Tone, string> = { ok: 'bg-[#16a34a]', near: 'bg-[#f59e0b]', no: 'bg-[#64748b]' };

function league(db: DB, p: Player) {
  return p.clubId ? db.clubById.get(p.clubId)?.league : undefined;
}

function Tile({ tone, label, children, arrow }: { tone: Tone; label: string; children: React.ReactNode; arrow?: 'up' | 'down' }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className={`anim-pop relative grid size-14 place-items-center rounded-lg text-white ${TONE[tone]}`}>
        {children}
        {arrow && <span className="absolute right-0.5 top-0 text-xs font-black text-white/90">{arrow === 'up' ? '▲' : '▼'}</span>}
      </div>
      <span className="text-[11px] font-bold uppercase text-mute">{label}</span>
    </div>
  );
}

function numTile(label: string, g?: number, s?: number) {
  if (g === undefined) return <Tile tone="no" label={label}>?</Tile>;
  const tone: Tone = s === undefined ? 'no' : g === s ? 'ok' : Math.abs(g - s) <= 2 ? 'near' : 'no';
  return (
    <Tile tone={tone} label={label} arrow={s === undefined || g === s ? undefined : s > g ? 'up' : 'down'}>
      <b className="text-xl">{g}</b>
    </Tile>
  );
}

function GuessRow({ db, g, s }: { db: DB; g: Player; s: Player }) {
  const sameClub = !!g.clubId && g.clubId === s.clubId;
  const lg = league(db, g);
  const clubTone: Tone = sameClub ? 'ok' : lg && lg === league(db, s) ? 'near' : 'no';
  const flag = flagSrc(g.nationality);
  const natTone: Tone = g.nationality === s.nationality ? 'ok' : g.region === s.region ? 'near' : 'no';
  return (
    <div className={`anim-rise rounded-xl p-3 ${g.id === s.id ? 'bg-neon/20 ring-2 ring-neon' : 'bg-panel'}`}>
      <div className="mb-2">
        <b className="block uppercase">{g.name}</b>
        <span className="text-xs font-semibold uppercase text-mute">{g.active ? g.club ?? '—' : 'Aposentado'}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Tile tone={clubTone} label="Time">
          <Shirt size={40} colors={clubColors(g.clubId)} title={g.club} />
        </Tile>
        <Tile tone={natTone} label="Nac.">
          {flag ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={flag} alt={g.nationality} className="size-9 rounded-full border-2 border-white object-cover" />
          ) : (
            <span className="text-[10px] font-bold leading-tight">{g.nationality}</span>
          )}
        </Tile>
        <Tile tone={g.pos === s.pos ? 'ok' : 'no'} label="Pos.">
          <b className="text-lg">{g.pos}</b>
        </Tile>
        {numTile('Idade', ageFrom(g.birth), ageFrom(s.birth))}
        {numTile('Camisa', g.number, s.number)}
      </div>
    </div>
  );
}

export default function QuemEOCraque({ db, rng, onFinish }: GameProps) {
  const [secret] = useState(() => pick(db.famous.filter((p) => p.active && p.photo && p.clubId).slice(0, 300), rng));
  const [guesses, setGuesses] = useState<Player[]>([]);
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState(false);
  const [showPhoto, setShowPhoto] = useState(true);

  const guess = (p: Player | null, raw: string) => {
    if (done) return;
    if (!p) return setMsg(`Não encontrei "${raw}". Escolha uma sugestão.`);
    if (guesses.some((g) => g.id === p.id)) return setMsg('Você já chutou esse.');
    const list = [p, ...guesses];
    setGuesses(list);
    setMsg('');
    const won = p.id === secret.id;
    if (won || list.length >= TRIES) {
      setDone(true);
      setTimeout(
        () =>
          onFinish({
            score: won ? 100 + (TRIES - list.length) * 25 + (showPhoto ? 0 : 50) : 0,
            correct: won ? 1 : 0,
            total: 1,
            won,
            summary: won ? `Acertou ${secret.name} em ${list.length} chute(s)!` : `Era ${secret.name} (${secret.nationality}, ${secret.pos}, ${secret.club}).`,
          }),
        1600,
      );
    }
  };

  const blur = done ? 0 : Math.max(4, 22 - guesses.length * 2.5);
  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="rounded-2xl bg-white p-4 text-[#0b1a12]">
        <div className="flex justify-center">
          {showPhoto || done ? (
            <PlayerPhoto p={secret} size={170} blur={blur} rounded="rounded-2xl" />
          ) : (
            <div className="grid size-[170px] place-items-center rounded-2xl bg-slate-200 text-5xl font-black text-slate-400">?</div>
          )}
        </div>
        <div className="mt-3 flex justify-center gap-2">
          <button className={`rounded-full px-3 py-1 text-xs font-bold ${showPhoto ? 'bg-[#0b1a12] text-white' : 'bg-slate-200'}`} onClick={() => setShowPhoto(true)} disabled={done}>
            Mostrar foto
          </button>
          <button className={`rounded-full px-3 py-1 text-xs font-bold ${!showPhoto ? 'bg-[#0b1a12] text-white' : 'bg-slate-200'}`} onClick={() => setShowPhoto(false)} disabled={done || guesses.length > 0}>
            Esconder foto (+50)
          </button>
        </div>
        {!done && (
          <div className="mt-3 [&_input]:border-2 [&_input]:border-[#0b1a12] [&_input]:bg-white [&_input]:text-[#0b1a12]">
            <PlayerSearch db={db} onSubmit={guess} resetKey={guesses.length} placeholder={`Chute ${guesses.length + 1} de ${TRIES}`} />
          </div>
        )}
      </div>
      {msg && <p className="text-center text-sm text-bad">{msg}</p>}
      <div className="space-y-2">
        {guesses.map((g) => (
          <GuessRow key={g.id} db={db} g={g} s={secret} />
        ))}
      </div>
      {!guesses.length && (
        <div className="card space-y-2 p-4 text-sm text-mute">
          <p>
            Você tem <b className="text-ink">8 chutes</b> para descobrir o jogador em atividade. A foto começa borrada e fica mais nítida a cada chute.
          </p>
          <p>
            <b className="text-[#16a34a]">Verde</b>: igual. <b className="text-[#f59e0b]">Laranja</b>: perto (mesma liga, mesmo continente, até 2 de diferença). Setas: o secreto tem mais (▲) ou menos (▼).
          </p>
        </div>
      )}
    </div>
  );
}
