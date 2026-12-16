import type { Metadata } from 'next';
import { Suspense } from 'react';
import MultiplayerHome from '@/components/mp/MultiplayerHome';

export const metadata: Metadata = { title: 'Multiplayer e salas privadas' };

export default function Page() {
  return (
    <div className="pt-6">
      <h1 className="h-display text-6xl">Multiplayer</h1>
      <p className="mb-5 text-mute">Salas privadas com código: Quiz em Grupo (até 8), Duelo X1 e Draft em Grupo.</p>
      <Suspense>
        <MultiplayerHome />
      </Suspense>
    </div>
  );
}
