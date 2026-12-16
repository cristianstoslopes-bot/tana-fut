import type { Metadata } from 'next';
import { DailyGrid, Scoreboard } from '@/components/HomeWidgets';

export const metadata: Metadata = { title: 'Desafio do Dia' };

export default function Page() {
  return (
    <div className="space-y-6 pt-6">
      <div>
        <h1 className="h-display text-6xl">Desafio do Dia</h1>
        <p className="max-w-2xl text-mute">Todo dia, à meia-noite, cada jogo diário gera uma partida nova, igual para todos (a partida é sorteada a partir da data). Jogue todos para subir no ranking diário e manter a sequência.</p>
      </div>
      <Scoreboard />
      <DailyGrid />
    </div>
  );
}
