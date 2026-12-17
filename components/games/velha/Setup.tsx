'use client';

import { useMemo, useState } from 'react';
import type { DB } from '@/lib/data';
import type { Rng } from '@/lib/rng';
import { builderOffers, byKey, makeVelhaGrid, type VCriterion, type VelhaOpts } from '@/lib/velha';
import PlayerSearch from '../../PlayerSearch';
import { CriterionIcon, criterionText } from '../../CriterionBadge';

/** Ordem do construtor de grade: coluna, linha, coluna, linha… (jogadores alternam). */
export const BUILD_ORDER: ('col' | 'row')[] = ['col', 'row', 'col', 'row', 'col', 'row'];

/** Escolher até 3 jogadores que o rival não poderá usar (fica escondido do rival). */
export function SuspPick({ db, title, hint, onDone }: { db: DB; title: string; hint?: string; onDone: (ids: string[]) => void }) {
  const [ids, setIds] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  return (
    <div className="card mx-auto max-w-lg space-y-3 p-5">
      <h3 className="h-display text-2xl">{title}</h3>
      <p className="text-sm text-mute">{hint ?? 'Escolha até 3 jogadores que o seu rival não poderá usar em nenhuma casa desta grade. Esconda a tela dele.'}</p>
      {ids.length < 3 && (
        <PlayerSearch
          db={db}
          resetKey={ids.length}
          button="Suspender"
          placeholder="Jogador para suspender"
          onSubmit={(p, raw) => {
            if (!p) return setMsg(`Não encontrei "${raw}".`);
            if (ids.includes(p.id)) return setMsg('Esse já está na lista.');
            setMsg('');
            setIds([...ids, p.id]);
          }}
        />
      )}
      {msg && <p className="text-xs text-bad">{msg}</p>}
      <ul className="space-y-1">
        {ids.map((id) => (
          <li key={id} className="flex items-center justify-between rounded-lg bg-turf px-3 py-1.5 text-sm">
            <span>🟥 {db.byId.get(id)?.name}</span>
            <button className="text-xs text-mute underline" onClick={() => setIds(ids.filter((x) => x !== id))}>
              tirar
            </button>
          </li>
        ))}
      </ul>
      <button className="btn-neon w-full" onClick={() => onDone(ids)}>
        {ids.length ? `Pronto (${ids.length} suspenso${ids.length > 1 ? 's' : ''})` : 'Seguir sem suspender'}
      </button>
    </div>
  );
}

/** Tela de "passe o aparelho" entre jogadores no mesmo celular. */
export function HandOff({ to, onGo }: { to: string; onGo: () => void }) {
  return (
    <div className="card mx-auto max-w-md space-y-3 p-6 text-center">
      <p className="text-5xl">📱</p>
      <h3 className="h-display text-3xl">Passe o aparelho para {to}</h3>
      <button className="btn-neon w-full" onClick={onGo}>
        Sou {to}, pode mostrar
      </button>
    </div>
  );
}

/**
 * Construtor de grade: os dois escolhem as condições alternadamente.
 * Só aparecem opções que combinam com o que já foi escolhido, para toda casa ter resposta.
 * `isAI(k)`: a escolha k é do computador (escolhe sozinho).
 */
export function GridBuilder({ db, opts, rng, names, chooserOf, canChoose, picks, onPick, onReset }: { db: DB; opts: VelhaOpts; rng: Rng; names: [string, string]; chooserOf: (k: number) => 0 | 1; canChoose: (k: number) => boolean; picks: string[]; onPick: (key: string) => void; onReset?: () => void }) {
  const k = picks.length;
  const rows: VCriterion[] = [],
    cols: VCriterion[] = [];
  picks.forEach((key, i) => {
    const c = byKey(db, key);
    if (c) (BUILD_ORDER[i] === 'col' ? cols : rows).push(c);
  });
  const sig = picks.join('|');
  const offers = useMemo(
    () => (k < 6 ? builderOffers(db, opts, rows, cols, BUILD_ORDER[k], rng) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, opts, sig],
  );
  const who = chooserOf(k);
  const mine = canChoose(k);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-1 rounded-2xl border-4 border-turf bg-[#1f7a3d] p-1">
        <div className="grid place-items-center rounded bg-[#3b2bd1] p-1 text-center text-xs font-extrabold text-white">MONTANDO</div>
        {[0, 1, 2].map((i) => (
          <Head key={i} c={cols[i]} active={BUILD_ORDER[k] === 'col' && cols.length === i} />
        ))}
        {[0, 1, 2].map((ri) => (
          <div key={ri} className="contents">
            <Head c={rows[ri]} active={BUILD_ORDER[k] === 'row' && rows.length === ri} />
            {[0, 1, 2].map((ci) => (
              <div key={ci} className="aspect-square rounded bg-[#2a9c4f]" />
            ))}
          </div>
        ))}
      </div>
      {k < 6 && (
        <div className="card space-y-2 p-3">
          <p className="text-center font-bold">
            {names[who]} escolhe a {BUILD_ORDER[k] === 'col' ? 'coluna' : 'linha'} {Math.floor(k / 2) + 1}
            {!mine && ' …'}
          </p>
          {offers.length ? (
            <div className="grid grid-cols-2 gap-2">
              {offers.map((c) => (
                <button key={c.key} disabled={!mine} onClick={() => onPick(c.key)} className="flex items-center gap-2 rounded-xl border border-line bg-panel p-2 text-left text-sm font-bold hover:border-neon disabled:opacity-60">
                  <CriterionIcon c={c} size={36} />
                  <span className="line-clamp-2 leading-tight">{criterionText(c)}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2 text-center">
              <p className="text-sm text-mute">Não sobrou condição que combine com as escolhidas.</p>
              {onReset && (
                <button className="btn-ghost w-full" onClick={onReset}>
                  Recomeçar a montagem
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Head({ c, active }: { c?: VCriterion; active: boolean }) {
  return (
    <div className={`grid min-h-16 place-items-center rounded bg-[#1b6b35] p-1 text-center ${active ? 'ring-2 ring-gold' : ''}`}>
      {c ? (
        <span className="flex flex-col items-center gap-0.5">
          <CriterionIcon c={c} size={30} />
          <span className="line-clamp-2 text-[10px] font-bold uppercase leading-tight">{criterionText(c)}</span>
        </span>
      ) : (
        <span className="text-xl text-white/40">?</span>
      )}
    </div>
  );
}

/** Grade pronta: pelo construtor (chaves escolhidas) ou sorteada. */
export function gridFrom(db: DB, opts: VelhaOpts, rng: Rng, picks?: string[]) {
  if (picks && picks.length === 6) {
    const rows: VCriterion[] = [],
      cols: VCriterion[] = [];
    picks.forEach((key, i) => (BUILD_ORDER[i] === 'col' ? cols : rows).push(byKey(db, key)!));
    return { rows, cols };
  }
  return makeVelhaGrid(db, opts, rng);
}
