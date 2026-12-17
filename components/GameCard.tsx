import Link from 'next/link';
import type { GameInfo } from '@/lib/games';
import GameSymbol from './GameSymbol';

export default function GameCard({ g, done, href }: { g: GameInfo; done?: number; href?: string }) {
  const to = href || (g.slug === 'leilao' ? '/leilao' : g.category === 'Multiplayer' ? `/multiplayer?modo=${g.slug}` : `/jogos/${g.slug}`);
  return (
    <Link href={to} className="card group relative flex min-h-44 flex-col overflow-hidden p-4 transition hover:-translate-y-0.5 hover:border-neon focus-visible:border-neon">
      <span aria-hidden className="pointer-events-none absolute -right-3 -top-3 opacity-15 transition group-hover:opacity-30" style={{ color: g.accent }}>
        <GameSymbol slug={g.slug} size={96} />
      </span>
      <span aria-hidden className="relative z-10 mb-3 grid h-11 w-11 place-items-center rounded-xl border-2" style={{ borderColor: g.accent, color: g.accent, background: g.accent + '1a' }}>
        <GameSymbol slug={g.slug} size={24} />
      </span>
      <div className="relative z-10 flex flex-wrap items-center gap-1.5">
        <span className="rounded-full border px-2 py-0.5 text-[11px] font-semibold" style={{ borderColor: g.accent + '66', color: g.accent }}>{g.category}</span>
        {g.tag && <span className="rounded-full border border-gold/50 px-2 py-0.5 text-[11px] font-semibold text-gold">{g.tag}</span>}
        {g.daily && <span className="rounded-full border border-line px-2 py-0.5 text-[11px] font-semibold">Diário</span>}
      </div>
      <h3 className="h-display mt-auto pt-6 text-3xl leading-none">{g.name}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-mute">{g.short}</p>
      {done !== undefined && <span className="absolute right-3 top-3 rounded-full bg-neon px-2 py-0.5 text-xs font-extrabold text-pitch">✓ {done}</span>}
    </Link>
  );
}
