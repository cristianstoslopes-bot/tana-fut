'use client';

import { useState } from 'react';
import type { Player } from '@/lib/types';
import { initials } from '@/lib/data';

export default function PlayerPhoto({ p, size = 64, blur = 0, className = '', rounded = 'rounded-xl' }: { p: Player; size?: number; blur?: number; className?: string; rounded?: string }) {
  const [err, setErr] = useState(false);
  const style = { width: size, height: size };
  if (!p.photo || err)
    return (
      <span style={style} className={`grid shrink-0 place-items-center bg-panel2 font-extrabold text-mute ${rounded} ${className}`} aria-label={`Sem foto de ${p.name}`}>
        <span style={{ fontSize: size * 0.34 }}>{initials(p.name)}</span>
      </span>
    );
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
