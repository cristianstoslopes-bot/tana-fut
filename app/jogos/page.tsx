import type { Metadata } from 'next';
import GamesCatalog from '@/components/GamesCatalog';
import { GAMES } from '@/lib/games';

export const metadata: Metadata = { title: 'Todos os jogos' };

export default function Page() {
  return (
    <div className="pt-6">
      <h1 className="h-display text-6xl">Todos os jogos</h1>
      <p className="mb-6 text-mute">{GAMES.length} modos. Todos funcionam com o banco de jogadores reais.</p>
      <GamesCatalog />
    </div>
  );
}
