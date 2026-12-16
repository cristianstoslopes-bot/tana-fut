import Link from 'next/link';
import type { GameInfo } from '@/lib/games';

export default function GameCard({ g, done, href }: { g: GameInfo; done?: number; href?: string }) {
  const to = href || (g.slug === 'leilao' ? '/leilao' : g.category === 'Multiplayer' ? `/multiplayer?modo=${g.slug}` : `/jogos/${g.slug}`);
  return (
    <Link href={to} className="card group relative flex min-h-44 flex-col overflow-hidden p-4 transition hover:-translate-y-0.5 hover:border-neon focus-visible:border-neon">
      <span aria-hidden className="h-display pointer-events-none absolute -right-2 -top-4 text-[92px] leading-none opacity-10 transition group-hover:opacity-25" style={{ color: g.accent }}>
        {g.glyph}
      </span>
      <div className="relative z-10 flex flex-wrap items-center gap-2">
        <span className="chip text-[11px]" style={{ borderColor: g.accent + '66', color: g.accent }}>{g.category}</span>
        {g.tag && <span className="chip border-gold/50 text-[11px] text-gold">{g.tag}</span>}
        {g.daily && <span className="chip text-[11px]">Diário</span>}
      </div>
      <h3 className="h-display mt-auto pt-6 text-3xl leading-none">{g.name}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-mute">{g.short}</p>
      {done !== undefined && <span className="absolute right-3 top-3 rounded-full bg-neon px-2 py-0.5 text-xs font-extrabold text-pitch">✓ {done}</span>}
    </Link>
  );
}
