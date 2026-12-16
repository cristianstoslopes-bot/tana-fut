'use client';

import { useState } from 'react';
import type { Player } from '@/lib/types';
import { clubColors, initials } from '@/lib/data';
import Shirt from './Shirt';

export default function PlayerPhoto({ p, size = 64, blur = 0, className = '', rounded = 'rounded-xl' }: { p: Player; size?: number; blur?: number; className?: string; rounded?: string }) {
  const [err, setErr] = useState(false);
  const style = { width: size, height: size };
  if (!p.photo || err) {
    if (blur)
      return (
        <span style={style} className={`grid shrink-0 place-items-center bg-panel2 text-mute ${rounded} ${className}`} aria-label="Jogador misterioso sem foto">
          <Shirt size={size * 0.8} title="Jogador misterioso" />
        </span>
      );
    const cid = p.clubId ?? p.clubs[p.clubs.length - 1]?.clubId;
    return (
      <span style={style} className={`grid shrink-0 place-items-center bg-panel2 ${rounded} ${className}`} title={`${p.name} (sem foto com licença livre; camisa nas cores do ${p.club ?? 'clube'})`}>
        <Shirt size={size * 0.86} colors={clubColors(cid)} label={p.number ?? initials(p.name)} title={`Camisa do ${p.club ?? 'clube'} de ${p.name}`} />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={p.photo}
      alt={blur ? 'Foto do jogador misterioso' : `Foto de ${p.name}`}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setErr(true)}
      style={{ ...style, filter: blur ? `blur(${blur}px)` : undefined, transition: 'filter .9s linear' }}
      className={`shrink-0 bg-panel2 object-cover object-top ${rounded} ${className}`}
    />
  );
}
