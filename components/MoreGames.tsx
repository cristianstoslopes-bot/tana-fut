import Link from 'next/link';
import { GAMES, type GameInfo } from '@/lib/games';
import GameSymbol from './GameSymbol';

export function gameHref(g: GameInfo) {
  return g.slug === 'leilao' ? '/leilao' : g.category === 'Multiplayer' ? `/multiplayer?modo=${g.slug}` : `/jogos/${g.slug}`;
}

export function GameIcon({ g, size = 44 }: { g: GameInfo; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-xl border-2" style={{ width: size, height: size, borderColor: g.accent, color: g.accent, background: g.accent + '1a' }} aria-hidden>
      <GameSymbol slug={g.slug} size={Math.round(size * 0.55)} />
    </span>
  );
}

/** Lista lateral "Mais jogos", mostrada ao lado de cada jogo. */
export default function MoreGames({ current }: { current?: string }) {
  const list = [...GAMES.filter((g) => g.slug === 'leilao'), ...GAMES.filter((g) => g.slug !== current && g.slug !== 'leilao' && g.slug !== 'salas')].slice(0, 12);
  return (
    <nav aria-label="Mais jogos">
      <h2 className="mb-3 text-sm font-extrabold uppercase tracking-wide">Mais jogos</h2>
      <ul className="space-y-2">
        {list.map((g) => (
          <li key={g.slug}>
            <Link href={gameHref(g)} className="flex items-center gap-3 rounded-xl p-1.5 transition hover:bg-panel">
              <GameIcon g={g} />
              <span className="min-w-0">
                <b className="block truncate text-sm">{g.name}</b>
                <span className={`rounded px-1.5 text-[10px] font-bold ${g.category === 'Multiplayer' ? 'bg-gold text-[#1a1300]' : g.daily ? 'bg-[#4f46e5] text-white' : 'bg-panel2 text-mute'}`}>
                  {g.category === 'Multiplayer' ? 'Multiplayer' : g.daily ? 'Diário' : g.category}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/jogos" className="mt-3 inline-block text-sm font-bold text-neon hover:underline">
        Ver todos os {GAMES.length} jogos →
      </Link>
    </nav>
  );
}
