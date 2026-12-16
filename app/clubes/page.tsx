import type { Metadata } from 'next';
import ClubsLibrary from '@/components/ClubsLibrary';

export const metadata: Metadata = { title: 'Clubes' };

export default function Page() {
  return (
    <div className="pt-6">
      <h1 className="h-display text-6xl">Clubes</h1>
      <p className="mb-4 text-mute">Clubes com pelo menos 3 jogadores no banco. Escudos só aparecem quando a imagem tem licença livre na Wikimedia Commons.</p>
      <ClubsLibrary />
    </div>
  );
}
