import type { Metadata } from 'next';
import { Suspense } from 'react';
import LeilaoHome from '@/components/leilao/LeilaoHome';

export const metadata: Metadata = { title: 'Leilão TANA: R$ 100 para montar seu time', description: 'Leilão de futebol ao vivo com a galera: R$ 100 por técnico, 10 segundos por lance e campeonato simulado.' };

export default function Page() {
  return (
    <div className="pt-6">
      <p className="text-sm font-bold uppercase tracking-widest text-gold">Multiplayer · 2 a 16 técnicos</p>
      <h1 className="h-display text-6xl">Leilão TANA</h1>
      <p className="mb-6 max-w-2xl text-mute">R$ 100 na mão, dez segundos por lance e um campeonato simulado no final. Escolha a liga, crie a sala e mande o link.</p>
      <Suspense>
        <LeilaoHome />
      </Suspense>
    </div>
  );
}
