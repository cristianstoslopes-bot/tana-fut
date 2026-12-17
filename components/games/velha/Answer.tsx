'use client';

import { useState } from 'react';
import type { DB } from '@/lib/data';
import type { Rng } from '@/lib/rng';
import type { Player } from '@/lib/types';
import { byKey, choicesFor, type VState, type VelhaOpts } from '@/lib/velha';
import PlayerSearch from '../../PlayerSearch';
import PlayerPhoto from '../../PlayerPhoto';
import { criterionText } from '../../CriterionBadge';

/** Campo de resposta da vez: busca por nome ou 4 opções (múltipla escolha). */
export default function VelhaAnswer({ db, s, sel, mc, opts, rng, who, onAnswer, disabled }: { db: DB; s: VState; sel: number | null; mc: boolean; opts: VelhaOpts; rng: Rng; who: 0 | 1; onAnswer: (p: Player) => void; disabled?: boolean }) {
  const [msg, setMsg] = useState('');
  const key = `${sel}-${s.moves}-${who}`;
  const [choices, setChoices] = useState<{ key: string; list: Player[] }>({ key: '', list: [] });
  if (mc && sel !== null && choices.key !== key) {
    const r = byKey(db, s.rows[Math.floor(sel / 3)]),
      c = byKey(db, s.cols[sel % 3]);
    const occupant = s.cells[sel]?.pid;
    setChoices({ key, list: r && c ? choicesFor(db, r, c, opts, rng, occupant ? [occupant] : []) : [] });
  }
  if (sel === null)
    return <p className="rounded-xl border border-line p-3 text-center text-sm text-mute">{disabled ? 'Aguarde a sua vez.' : 'Escolha uma casa da grade.'}</p>;
  const r = byKey(db, s.rows[Math.floor(sel / 3)]),
    c = byKey(db, s.cols[sel % 3]);
  const steal = !!s.cells[sel];
  return (
    <div className="space-y-2">
      <p className="text-center text-sm">
        {steal && <b className="text-bad">Roubo: </b>}
        <b>{r && criterionText(r)}</b> + <b>{c && criterionText(c)}</b>
        {steal && <span className="text-mute"> (diga outro jogador que não seja {db.byId.get(s.cells[sel]!.pid)?.name})</span>}
      </p>
      {mc ? (
        <div className="grid grid-cols-2 gap-1.5">
          {choices.list.map((p) => (
            <button key={p.id} disabled={disabled} className="flex items-center gap-2 rounded-xl border border-line bg-panel p-1.5 text-left text-sm font-bold hover:border-neon disabled:opacity-50" onClick={() => onAnswer(p)}>
              <PlayerPhoto p={p} size={34} rounded="rounded-full" />
              <span className="line-clamp-2 leading-tight">{p.name}</span>
            </button>
          ))}
        </div>
      ) : (
        <PlayerSearch
          db={db}
          disabled={disabled}
          resetKey={key}
          placeholder={`${s.names[who]}, digite o jogador`}
          onSubmit={(p, raw) => {
            if (!p) return setMsg(`Não encontrei "${raw}". Escolha uma das sugestões.`);
            setMsg('');
            onAnswer(p);
          }}
        />
      )}
      {msg && <p className="text-center text-xs text-bad">{msg}</p>}
    </div>
  );
}
