'use client';

import type { Criterion } from '@/lib/criteria';
import { clubColors } from '@/lib/data';
import { flagSrc } from '@/lib/flags';
import Shirt from './Shirt';

function Icon({ c, size }: { c: Criterion; size: number }) {
  if (c.type === 'clube') {
    const id = c.key.slice('clube:'.length);
    return <Shirt colors={clubColors(id)} size={size} title={`Camisa nas cores do ${c.label}`} />;
  }
  if (c.type === 'selecao') {
    const src = flagSrc(c.label);
    if (src)
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={src} alt={`Bandeira: ${c.label}`} width={size} height={size} className="shrink-0 rounded-full border-2 border-white/80 object-cover" style={{ width: size * 0.86, height: size * 0.86 }} />;
  }
  const glyph = c.type === 'posicao' ? { Goleiro: '🧤', Defensor: '🛡️', 'Meio-campista': '🎯', Atacante: '⚽' }[c.label] ?? '⚽' : c.type === 'premio' ? '🏆' : c.type === 'decada' ? '📅' : '⭐';
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-white/10" style={{ width: size * 0.86, height: size * 0.86, fontSize: size * 0.42 }} aria-hidden>
      {glyph}
    </span>
  );
}

/** Cabeçalho de linha/coluna das grades: ícone (camisa, bandeira, posição, troféu) + texto curto. */
export default function CriterionBadge({ c, size = 44 }: { c: Criterion; size?: number }) {
  return (
    <div className="flex h-full min-h-20 flex-col items-center justify-center gap-1 p-1 text-center" title={`${c.small} ${c.label}`}>
      <Icon c={c} size={size} />
      <span className="h-display line-clamp-2 text-[11px] uppercase leading-none tracking-wide text-ink sm:text-sm">
        {c.type === 'clube' || c.type === 'selecao' ? c.label : `${c.small} ${c.label}`}
      </span>
    </div>
  );
}
