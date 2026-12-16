'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import Logo from './Logo';
import { GAMES, type GameCategory } from '@/lib/games';
import { GameIcon, gameHref } from './MoreGames';

const CATS: GameCategory[] = ['Multiplayer', 'Desafio', 'Quiz', 'Estratégia', 'Em grupo'];
import { displayName, levelOf, useMounted, useProfile } from '@/lib/profile';

const NAV = [
  { href: '/leilao', label: 'Leilão R$ 100' },
  { href: '/desafio-do-dia', label: 'Desafio do Dia' },
  { href: '/multiplayer', label: 'Multiplayer' },
  { href: '/ranking', label: 'Ranking' },
  { href: '/jogadores', label: 'Jogadores' },
  { href: '/clubes', label: 'Clubes' },
];

export default function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [games, setGames] = useState(false);
  const p = useProfile();
  const mounted = useMounted();
  const lv = levelOf(p.xp);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-pitch/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <button className="btn-ghost h-11 gap-2 px-3" aria-label="Menu de jogos" aria-expanded={games} onClick={() => (setGames(!games), setOpen(false))}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
          </svg>
          <span className="hidden text-sm font-bold sm:inline">Jogos</span>
        </button>
        <Link href="/" aria-label="TANA FUT, início" onClick={() => (setOpen(false), setGames(false))}>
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
      {games && (
        <div className="absolute inset-x-0 top-16 z-50 max-h-[calc(100vh-4rem)] overflow-y-auto border-b border-line bg-pitch shadow-2xl">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-5 sm:grid-cols-2 lg:grid-cols-5">
            {CATS.map((c) => (
              <div key={c}>
                <p className="mb-2 text-xs font-extrabold uppercase tracking-widest text-mute">{c}</p>
                <ul className="space-y-1">
                  {GAMES.filter((g) => g.category === c).map((g) => (
                    <li key={g.slug}>
                      <Link href={gameHref(g)} onClick={() => setGames(false)} className="flex items-center gap-2 rounded-lg p-1 text-sm font-bold hover:bg-panel hover:text-neon">
                        <GameIcon g={g} size={30} />
                        {g.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mx-auto max-w-6xl px-4 pb-4">
            <Link href="/jogos" onClick={() => setGames(false)} className="text-sm font-bold text-neon hover:underline">
              Ver catálogo completo →
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
