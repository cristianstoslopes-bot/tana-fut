'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import Logo from './Logo';
import { displayName, levelOf, useMounted, useProfile } from '@/lib/profile';

const NAV = [
  { href: '/jogos', label: 'Jogos' },
  { href: '/desafio-do-dia', label: 'Desafio do Dia' },
  { href: '/multiplayer', label: 'Multiplayer' },
  { href: '/ranking', label: 'Ranking' },
  { href: '/jogadores', label: 'Jogadores' },
  { href: '/clubes', label: 'Clubes' },
];

export default function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const p = useProfile();
  const mounted = useMounted();
  const lv = levelOf(p.xp);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-pitch/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link href="/" aria-label="TANA FUT, início" onClick={() => setOpen(false)}>
          <Logo />
        </Link>
        <nav className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-16 flex-col gap-1 border-b border-line bg-pitch p-3 lg:static lg:ml-4 lg:flex lg:flex-row lg:border-0 lg:bg-transparent lg:p-0`}>
          {NAV.map((n) => {
            const on = path === n.href || path.startsWith(n.href + '/');
            return (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={`rounded-lg px-3 py-2.5 text-sm font-bold transition hover:text-neon ${on ? 'text-neon' : 'text-mute'}`}>
                {n.label}
              </Link>
            );
          })}
        </nav>
        <Link href="/perfil" className="ml-auto flex items-center gap-2 rounded-full border border-line bg-panel py-1 pl-1 pr-3 text-sm font-bold hover:border-neon">
          <span className="grid size-8 place-items-center rounded-full bg-neon text-[13px] font-extrabold text-[#04140b]">{mounted ? lv.level : 1}</span>
          <span className="max-w-[9rem] truncate">{mounted ? displayName(p) : 'Visitante'}</span>
        </Link>
        <button className="btn-ghost size-11 p-0 lg:hidden" aria-label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>
    </header>
  );
}
