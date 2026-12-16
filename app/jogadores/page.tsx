import type { Metadata } from 'next';
import PlayersLibrary from '@/components/PlayersLibrary';

export const metadata: Metadata = { title: 'Jogadores' };

export default function Page() {
  return (
    <div className="pt-6">
      <h1 className="h-display text-6xl">Jogadores</h1>
      <PlayersLibrary />
    </div>
  );
}
