'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useDB } from '@/lib/data';
import { norm } from '@/lib/text';
import type { Club } from '@/lib/types';
import { Loading } from './kit';
import Shirt from './Shirt';

export function Crest({ c, size = 48 }: { c: Club; size?: number }) {
  if (c.crest)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={c.crest} alt={`Escudo do ${c.name}`} width={size} height={size} loading="lazy" className="shrink-0 object-contain" style={{ width: size, height: size }} />;
  if (c.colors) return <Shirt colors={c.colors} size={size} title={`Camisa nas cores do ${c.name}`} />;
  return (
    <span className="grid shrink-0 place-items-center rounded-full border-2 border-line bg-panel2 font-extrabold text-mute" style={{ width: size, height: size, fontSize: size * 0.3 }} aria-hidden>
      {c.name.replace(/[^A-Za-zÀ-ú ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}
    </span>
  );
}

export default function ClubsLibrary() {
  const { db, error } = useDB();
  const [q, setQ] = useState('');
  const [country, setCountry] = useState('');
  const clubs = useMemo(() => (db ? db.clubs.filter((c) => c.players.length >= 3).sort((a, b) => b.players.length - a.players.length) : []), [db]);
  const countries = useMemo(() => [...new Set(clubs.map((c) => c.country).filter(Boolean))].sort() as string[], [clubs]);
  if (error) return <p className="card p-6 text-bad">{error}</p>;
  if (!db) return <Loading />;
  const list = clubs.filter((c) => (!q || norm(c.name).includes(norm(q))) && (!country || c.country === country));
  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap gap-2 p-3">
        <input className="input w-full md:w-72" placeholder="Buscar clube" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar clube" />
        <select className="input w-auto" value={country} onChange={(e) => setCountry(e.target.value)} aria-label="País">
          <option value="">Todos os países</option>
          {countries.map((c) => <option key={c}>{c}</option>)}
        </select>
        <span className="ml-auto self-center text-sm text-mute">{list.length} clubes</span>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {list.slice(0, 240).map((c) => (
          <li key={c.id}>
            <Link href={`/clubes/${c.id}`} className="card flex items-center gap-3 p-3 transition hover:border-neon">
              <Crest c={c} />
              <span className="min-w-0">
                <b className="block truncate">{c.name}</b>
                <span className="text-xs text-mute">{[c.country, c.league].filter(Boolean).join(' · ') || 'Clube'} · {c.players.length} jogadores no banco</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
