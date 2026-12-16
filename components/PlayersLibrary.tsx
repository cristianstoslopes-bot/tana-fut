'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { filterPlayers, POS_LABEL, POS_ORDER, useDB } from '@/lib/data';
import PlayerPhoto from './PlayerPhoto';
import { Loading } from './kit';

const PAGE = 48;
const REGIONS = ['TODOS', 'Europa', 'América do Sul', 'África', 'Ásia', 'América do Norte e Central', 'Oceania'];

export default function PlayersLibrary() {
  const { db, error } = useDB();
  const [q, setQ] = useState('');
  const [pos, setPos] = useState('TODOS');
  const [region, setRegion] = useState('TODOS');
  const [onlyActive, setOnlyActive] = useState(false);
  const [onlyPhoto, setOnlyPhoto] = useState(false);
  const [n, setN] = useState(PAGE);
  const list = useMemo(() => {
    if (!db) return [];
    return filterPlayers(db, { q, pos, region }).filter((p) => (!onlyActive || p.active) && (!onlyPhoto || p.photo));
  }, [db, q, pos, region, onlyActive, onlyPhoto]);
  if (error) return <p className="card p-6 text-bad">{error}</p>;
  if (!db) return <Loading />;
  const withPhoto = db.players.filter((p) => p.photo).length;
  return (
    <div className="space-y-4">
      <p className="text-mute">{db.players.length.toLocaleString('pt-BR')} jogadores · {withPhoto.toLocaleString('pt-BR')} com foto de licença livre · ordenados por relevância</p>
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <input className="input w-full md:w-72" placeholder="Nome, clube ou país" value={q} onChange={(e) => { setQ(e.target.value); setN(PAGE); }} aria-label="Buscar jogador" />
        <select className="input w-auto" value={pos} onChange={(e) => { setPos(e.target.value); setN(PAGE); }} aria-label="Posição">
          <option value="TODOS">Todas as posições</option>
          {POS_ORDER.map((p) => <option key={p} value={p}>{POS_LABEL[p]}</option>)}
        </select>
        <select className="input w-auto" value={region} onChange={(e) => { setRegion(e.target.value); setN(PAGE); }} aria-label="Continente">
          {REGIONS.map((r) => <option key={r} value={r}>{r === 'TODOS' ? 'Todos os continentes' : r}</option>)}
        </select>
        <label className="chip cursor-pointer"><input type="checkbox" className="accent-[#22e57a]" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} /> Em atividade</label>
        <label className="chip cursor-pointer"><input type="checkbox" className="accent-[#22e57a]" checked={onlyPhoto} onChange={(e) => setOnlyPhoto(e.target.checked)} /> Com foto</label>
        <span className="ml-auto text-sm text-mute">{list.length} resultado(s)</span>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {list.slice(0, n).map((p) => (
          <li key={p.id}>
            <Link href={`/jogadores/${p.id}`} className="card flex h-full flex-col items-center gap-2 p-3 text-center transition hover:border-neon">
              <PlayerPhoto p={p} size={96} />
              <b className="line-clamp-2 leading-tight">{p.name}</b>
              <span className="text-xs text-mute">{p.pos} · {p.nationality}</span>
              <span className="line-clamp-1 text-xs text-dim">{p.active ? p.club : 'Aposentado'}</span>
            </Link>
          </li>
        ))}
      </ul>
      {n < list.length && <button className="btn-ghost w-full" onClick={() => setN(n + PAGE)}>Mostrar mais</button>}
    </div>
  );
}
