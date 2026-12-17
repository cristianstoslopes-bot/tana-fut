'use client';

import type { Criterion } from '@/lib/criteria';
import { clubColors, useDB } from '@/lib/data';
import { flagSrc } from '@/lib/flags';
import Shirt from './Shirt';
import PlayerPhoto from './PlayerPhoto';

const POS_ICON: Record<string, string> = { Goleiro: '🧤', Defensor: '🛡️', 'Meio-campista': '🎯', Atacante: '⚽' };
const AWARD_ICON: Record<string, string> = { ballon: '🥇', bota: '👟', 'golden-boy': '🌟', fifabest: '🌍', 'uefa-time': '⭐', fifpro: '🏅', bravo: '🏆' };

function Disc({ size, children, className = '' }: { size: number; children: React.ReactNode; className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-full bg-white/10 ${className}`} style={{ width: size * 0.86, height: size * 0.86, fontSize: size * 0.42 }} aria-hidden>
      {children}
    </span>
  );
}

/** Ícone da condição: escudo do clube (ou camisa nas cores), bandeira, troféu, posição, década, colega de time. */
export function CriterionIcon({ c, size = 44 }: { c: Criterion & { icon?: string; photoOf?: string }; size?: number }) {
  const { db } = useDB();
  const [kind, id] = [c.key.slice(0, c.key.indexOf(':')), c.key.slice(c.key.indexOf(':') + 1)];
  if (kind === 'clube') {
    const club = db?.clubById.get(id);
    if (club?.crest)
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={club.crest} alt={`Escudo do ${c.label}`} width={size} height={size} loading="lazy" className="shrink-0 object-contain drop-shadow" style={{ width: size * 0.9, height: size * 0.9 }} />;
    return <Shirt colors={clubColors(id)} size={size} title={`Camisa nas cores do ${c.label}`} />;
  }
  if (kind === 'selecao') {
    const src = flagSrc(c.label);
    if (src)
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={src} alt={`Bandeira: ${c.label}`} width={size} height={size} className="shrink-0 rounded-full border-2 border-white/80 object-cover" style={{ width: size * 0.86, height: size * 0.86 }} />;
    return <Disc size={size}>🏳️</Disc>;
  }
  if (kind === 'colega') {
    const p = db?.byId.get(c.photoOf ?? id);
    if (p) return <PlayerPhoto p={p} size={Math.round(size * 0.9)} rounded="rounded-full" className="ring-2 ring-white/80" />;
  }
  if (kind === 'decada')
    return (
      <span className="h-display grid shrink-0 place-items-center rounded-full bg-white text-[#0b1a12]" style={{ width: size * 0.86, height: size * 0.86, fontSize: size * 0.36 }} aria-hidden>
        {c.label === '2000' ? '00s' : `${c.label}s`}
      </span>
    );
  const glyph = kind === 'posicao' ? (POS_ICON[c.label] ?? '⚽') : kind === 'premio' ? (AWARD_ICON[id] ?? '🏆') : (c.icon ?? '⭐');
  return <Disc size={size}>{glyph}</Disc>;
}

/** Texto curto da condição, como aparece nas grades. */
export function criterionText(c: Criterion) {
  if (c.key.startsWith('clube:') || c.key.startsWith('selecao:')) return c.label;
  if (c.key.startsWith('decada:')) return `Nascido nos anos ${c.label === '2000' ? '2000' : c.label}`;
  return `${c.small} ${c.label}`;
}

/** Cabeçalho de linha/coluna das grades: ícone + texto curto. */
export default function CriterionBadge({ c, size = 44 }: { c: Criterion; size?: number }) {
  return (
    <div className="flex h-full min-h-20 flex-col items-center justify-center gap-1 p-1 text-center" title={`${c.small} ${c.label}`}>
      <CriterionIcon c={c} size={size} />
      <span className="h-display line-clamp-2 text-[11px] uppercase leading-none tracking-wide text-ink sm:text-sm">{criterionText(c)}</span>
    </div>
  );
}
