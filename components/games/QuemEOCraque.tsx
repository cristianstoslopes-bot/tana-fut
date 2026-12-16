'use client';

import { useMemo, useState } from 'react';
import type { GameProps } from './types';
import { pick } from '@/lib/rng';
import { ageFrom } from '@/lib/text';
import type { Player } from '@/lib/types';
import PlayerSearch from '../PlayerSearch';
import PlayerPhoto from '../PlayerPhoto';
import { HUD } from '../kit';

const TRIES = 8;
type Cell = { v: string; tone: 'ok' | 'near' | 'no'; arrow?: '↑' | '↓' };

function compare(g: Player, s: Player): Cell[] {
  const ga = ageFrom(g.birth, g.death), sa = ageFrom(s.birth, s.death);
  const num = (a?: number, b?: number, unit = ''): Cell =>
    a === undefined || b === undefined ? { v: '?', tone: 'no' } : a === b ? { v: `${a}${unit}`, tone: 'ok' } : { v: `${a}${unit}`, tone: Math.abs(a - b) <= 3 ? 'near' : 'no', arrow: b > a ? '↑' : '↓' };
  const shared = g.clubs.some((c) => s.clubs.some((d) => d.clubId === c.clubId));
  return [
    { v: g.nationality, tone: g.nationality === s.nationality ? 'ok' : g.region === s.region ? 'near' : 'no' },
    { v: g.pos, tone: g.pos === s.pos ? 'ok' : 'no' },
    { v: g.active ? g.club || '—' : 'Aposentado', tone: g.active && s.active && g.clubId === s.clubId ? 'ok' : shared ? 'near' : 'no' },
    num(ga, sa),
    num(g.height, s.height, ''),
  ];
}

export default function QuemEOCraque({ db, rng, onFinish }: GameProps) {
  const secret = useMemo(() => pick(db.famous.slice(0, 350).filter((p) => !p.death), rng), [db, rng]);
  const [guesses, setGuesses] = useState<Player[]>([]);
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState(false);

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
      setTimeout(() => onFinish({
        score: won ? 100 + (TRIES - list.length) * 25 : 0, correct: won ? 1 : 0, total: 1, won,
        summary: won ? `Acertou ${secret.name} em ${list.length} chute(s)!` : `Era ${secret.name} (${secret.nationality}, ${secret.pos}${secret.active ? `, ${secret.club}` : ''}).`,
      }), 1400);
    }
  };

  const toneCls = { ok: 'bg-neon text-pitch', near: 'bg-gold text-pitch', no: 'bg-panel2 text-ink' };
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <HUD items={[{ label: 'Chutes', value: `${guesses.length}/${TRIES}` }, { label: 'Vale agora', value: 100 + (TRIES - guesses.length - 1) * 25, tone: 'gold' }]} />
      <div className="card flex items-center gap-4 p-4">
        <PlayerPhoto p={secret} size={88} blur={done ? 0 : 16} />
        <p className="text-sm text-mute">Chute um jogador. Cada chute mostra o que ele tem em comum com o craque secreto. <b className="text-neon">Verde</b>: igual. <b className="text-gold">Amarelo</b>: perto (mesmo continente, já jogaram no mesmo clube, até 3 anos ou 3 cm de diferença). Setas indicam se o secreto tem mais ou menos.</p>
      </div>
      {!done && <PlayerSearch db={db} onSubmit={guess} resetKey={guesses.length} />}
      {msg && <p className="text-sm text-bad">{msg}</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-separate border-spacing-1 text-center text-xs sm:text-sm">
          <thead><tr className="text-mute">{['Jogador', 'Seleção', 'Pos.', 'Clube', 'Idade', 'Altura'].map((h) => <th key={h} className="font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {guesses.map((g) => (
              <tr key={g.id} className="anim-pop">
                <td className={`rounded-lg px-2 py-2 text-left font-bold ${g.id === secret.id ? 'bg-neon text-pitch' : 'bg-panel'}`}>{g.name}</td>
                {compare(g, secret).map((c, i) => <td key={i} className={`rounded-lg px-2 py-2 font-semibold ${toneCls[c.tone]}`}>{c.v}{c.arrow ? ` ${c.arrow}` : ''}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
