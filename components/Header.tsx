"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Logo from "./Logo";
import { GAMES, type GameCategory } from "@/lib/games";
import { GameIcon, gameHref } from "./MoreGames";
import { displayName, levelOf, useMounted, useProfile } from "@/lib/profile";

const CATS: GameCategory[] = [
  "Multiplayer",
  "Desafio",
  "Quiz",
  "Estratégia",
  "Em grupo",
];

const NAV = [
  { href: "/leilao", label: "Leilão R$ 100" },
  { href: "/desafio-do-dia", label: "Desafio do Dia" },
  { href: "/multiplayer", label: "Multiplayer" },
  { href: "/ranking", label: "Ranking" },
  { href: "/jogadores", label: "Jogadores" },
  { href: "/clubes", label: "Clubes" },
];

export default function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const p = useProfile();
  const mounted = useMounted();
  const lv = levelOf(p.xp);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  const close = () => setOpen(false);
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-pitch/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:h-16 sm:gap-3 sm:px-4">
          <button
            className="btn-ghost h-10 gap-2 px-2.5"
            aria-label="Abrir menu de jogos"
            aria-expanded={open}
            aria-controls="menu-lateral"
            onClick={() => setOpen(true)}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
            <span className="hidden text-sm font-bold sm:inline">Jogos</span>
          </button>
          <Link href="/" aria-label="TANA FUT, início" onClick={close}>
            <Logo />
          </Link>
          <nav className="ml-3 hidden gap-1 lg:flex" aria-label="Principal">
            {NAV.map((n) => {
              const on = path === n.href || path.startsWith(n.href + "/");
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={`rounded-lg px-2.5 py-2 text-sm font-bold transition hover:text-neon ${on ? "text-neon" : "text-mute"}`}
                >
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <Link
            href="/perfil"
            className="ml-auto flex items-center gap-2 rounded-full border border-line bg-panel py-1 pl-1 pr-3 text-sm font-bold hover:border-neon"
          >
            <span className="grid size-7 place-items-center rounded-full bg-neon text-[12px] font-extrabold text-[#04140b] sm:size-8">
              {mounted ? lv.level : 1}
            </span>
            <span className="max-w-[7rem] truncate sm:max-w-[9rem]">
              {mounted ? displayName(p) : "Visitante"}
            </span>
          </Link>
        </div>
      </header>

      {/* Menu lateral: nome do jogo e uma linha sobre ele (fora do header: o blur dele prenderia o fixed) */}
      <div
        className={`fixed inset-0 z-[60] ${open ? "" : "pointer-events-none"}`}
        aria-hidden={!open}
      >
        <div
          className={`absolute inset-0 bg-black/60 transition-opacity ${open ? "opacity-100" : "opacity-0"}`}
          onClick={close}
        />
        <aside
          id="menu-lateral"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de jogos"
          className={`absolute inset-y-0 left-0 flex w-[88vw] max-w-sm flex-col border-r border-line bg-pitch shadow-2xl transition-transform duration-200 ${open ? "translate-x-0" : "-translate-x-full"}`}
        >
          <div className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-3">
            <Link
              href="/"
              onClick={close}
              aria-label="TANA FUT, início"
              tabIndex={open ? 0 : -1}
            >
              <Logo />
            </Link>
            <button
              className="btn-ghost ml-auto size-10 p-0"
              aria-label="Fechar menu"
              onClick={close}
              tabIndex={open ? 0 : -1}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                aria-hidden
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-2 pb-6">
            <div className="grid grid-cols-2 gap-1 border-b border-line py-2">
              {[
                { href: "/", label: "Início" },
                ...NAV,
                { href: "/anuncie", label: "Anuncie aqui" },
              ].map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  onClick={close}
                  tabIndex={open ? 0 : -1}
                  className={`rounded-lg px-2 py-2 text-sm font-bold hover:bg-panel ${path === n.href ? "text-neon" : "text-ink"}`}
                >
                  {n.label}
                </Link>
              ))}
            </div>
            {CATS.map((c) => (
              <div key={c} className="pt-3">
                <p className="px-2 pb-1 text-[11px] font-extrabold uppercase tracking-widest text-mute">
                  {c === "Multiplayer" ? "Jogue com amigos" : c}
                </p>
                <ul>
                  {GAMES.filter((g) => g.category === c)
                    .sort(
                      (a, b) =>
                        Number(b.slug === "leilao") -
                        Number(a.slug === "leilao"),
                    )
                    .map((g) => {
                      const href = gameHref(g);
                      const on = path === href;
                      return (
                        <li key={g.slug}>
                          <Link
                            href={href}
                            onClick={close}
                            tabIndex={open ? 0 : -1}
                            className={`flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-panel ${on ? "bg-panel" : ""}`}
                          >
                            <GameIcon g={g} size={38} />
                            <span className="min-w-0">
                              <b
                                className={`block truncate text-sm ${on ? "text-neon" : ""}`}
                              >
                                {g.name}
                              </b>
                              <span className="line-clamp-1 text-xs text-mute">
                                {g.short}
                              </span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                </ul>
              </div>
            ))}
            <Link
              href="/jogos"
              onClick={close}
              tabIndex={open ? 0 : -1}
              className="mt-3 block px-2 text-sm font-bold text-neon hover:underline"
            >
              Ver todos os jogos →
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
