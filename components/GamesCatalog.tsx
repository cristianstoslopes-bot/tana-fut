'use client';

import { useState } from 'react';
import { GAMES, type GameCategory } from '@/lib/games';
import { norm } from '@/lib/text';
import GameCard from './GameCard';

const FILTERS: ('Todos' | GameCategory)[] = ['Todos', 'Desafio', 'Quiz', 'Estratégia', 'Em grupo', 'Multiplayer'];

export default function GamesCatalog() {
  const [f, setF] = useState<(typeof FILTERS)[number]>('Todos');
  const [q, setQ] = useState('');
  const list = GAMES.filter((g) => (f === 'Todos' || g.category === f) && (!q || norm(g.name + ' ' + g.short + ' ' + g.genre).includes(norm(q))));
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {FILTERS.map((x) => (
          <button key={x} className={x === f ? 'chip chip-on' : 'chip'} onClick={() => setF(x)} aria-pressed={x === f}>{x}</button>
        ))}
        <input className="input ml-auto w-full sm:w-64" placeholder="Buscar jogo" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar jogo" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {list.map((g) => <GameCard key={g.slug} g={g} />)}
      </div>
      {!list.length && <p className="text-mute">Nenhum jogo encontrado.</p>}
    </>
  );
}
