'use client';

import type { DB } from '@/lib/data';
import { byKey, type VState } from '@/lib/velha';
import CriterionBadge from '../../CriterionBadge';
import PlayerPhoto from '../../PlayerPhoto';
import Shirt from '../../Shirt';

export const SIDE = [
  { mark: 'X', text: 'text-neon', ring: 'ring-neon', bg: 'bg-[#1d9e55]', chip: 'bg-neon text-[#04140b]' },
  { mark: 'O', text: 'text-gold', ring: 'ring-gold', bg: 'bg-[#a77c13]', chip: 'bg-gold text-[#1a1300]' },
] as const;

/** Placar no topo: P1 × P2, de quem é a vez, roubos que sobram. */
export function VelhaTop({ s, series, me }: { s: VState; series?: [number, number]; me?: 0 | 1 }) {
  const stealText = (n: number) => (n < 0 ? '∞' : String(n));
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex overflow-hidden rounded-lg font-extrabold">
        <span className={`px-3 py-1.5 ${SIDE[0].chip}`}>
          X · {s.names[0]}
          {me === 0 && ' (você)'}
        </span>
        <span className="bg-white px-3 py-1.5 tabular-nums text-black">{series ? `${series[0]} - ${series[1]}` : 'vs'}</span>
        <span className={`px-3 py-1.5 ${SIDE[1].chip}`}>
          {s.names[1]}
          {me === 1 && ' (você)'} · O
        </span>
      </div>
      {s.winner === null && (
        <span className={`rounded-lg px-3 py-1.5 text-sm font-extrabold ${SIDE[s.turn].chip}`} aria-live="polite">
          Vez de {s.names[s.turn]}
        </span>
      )}
      {(s.steals[0] !== 0 || s.steals[1] !== 0) && (
        <span className="text-xs text-mute">
          Roubos: X {stealText(s.steals[0])} · O {stealText(s.steals[1])}
        </span>
      )}
    </div>
  );
}

/** Grade 3×3 com cabeçalhos (escudos, bandeiras, prêmios…) e as casas marcadas com X/O e a foto. */
export default function VelhaBoard({ db, s, sel, onCell, canPick, corner = 'TANA' }: { db: DB; s: VState; sel: number | null; onCell: (i: number) => void; canPick: (i: number) => boolean; corner?: string }) {
  const rows = s.rows.map((k) => byKey(db, k)!),
    cols = s.cols.map((k) => byKey(db, k)!);
  return (
    <div className="overflow-hidden rounded-2xl border-4 border-turf bg-[#1f7a3d]">
      <div className="grid grid-cols-4">
        <div className="grid place-items-center bg-[#3b2bd1] p-2 text-center">
          <span className="h-display text-lg leading-none text-white">
            {corner}
            <br />
            <span className="text-neon">VELHA</span>
          </span>
        </div>
        {cols.map((c, i) => (
          <div key={i} className="bg-[#1b6b35]">
            {c ? <CriterionBadge c={c} /> : <span className="grid h-full min-h-20 place-items-center text-2xl text-white/40">?</span>}
          </div>
        ))}
        {rows.map((r, ri) => (
          <div key={ri} className="contents">
            <div className="bg-[#1b6b35]">{r ? <CriterionBadge c={r} /> : <span className="grid h-full min-h-20 place-items-center text-2xl text-white/40">?</span>}</div>
            {cols.map((c, ci) => {
              const i = ri * 3 + ci;
              const m = s.cells[i];
              const p = m ? db.byId.get(m.pid) : undefined;
              const win = s.line?.includes(i);
              const on = sel === i;
              const ok = canPick(i);
              return (
                <button
                  key={ci}
                  type="button"
                  disabled={!ok}
                  onClick={() => onCell(i)}
                  aria-label={m ? `${p?.name ?? ''}, casa de ${s.names[m.who]}` : `Casa ${r?.label ?? ''} e ${c?.label ?? ''}`}
                  className={`relative flex aspect-square flex-col items-center justify-center gap-1 border border-black/10 p-1 transition ${
                    m ? SIDE[m.who].bg : on ? 'bg-[#45c86d] ring-4 ring-inset ring-gold' : ok ? 'bg-[#2a9c4f] hover:bg-[#34ad5a]' : 'bg-[#2a9c4f]'
                  } ${win ? 'ring-4 ring-inset ring-white' : ''} ${m && on ? 'ring-4 ring-inset ring-bad' : ''}`}
                >
                  {m ? (
                    <>
                      <span className={`absolute left-1 top-0.5 h-display text-2xl text-white drop-shadow`}>{SIDE[m.who].mark}</span>
                      {p && <PlayerPhoto p={p} size={52} rounded="rounded-full" className="ring-2 ring-white" />}
                      <span className="line-clamp-2 text-[11px] font-extrabold uppercase leading-tight text-white drop-shadow">{p?.name}</span>
                    </>
                  ) : (
                    <>
                      <span className="relative opacity-40">
                        <Shirt size={52} colors={['#1d6f37']} />
                        <span className="absolute inset-0 grid place-items-center pb-1 text-2xl font-black text-white/70">+</span>
                      </span>
                      <span className="h-display text-[10px] uppercase text-white/45">Achar jogador</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
