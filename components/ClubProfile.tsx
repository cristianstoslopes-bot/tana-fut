'use client';

import Link from 'next/link';
import { useDB } from '@/lib/data';
import PlayerPhoto from './PlayerPhoto';
import { Loading } from './kit';
import { Crest } from './ClubsLibrary';
import type { Player } from '@/lib/types';

function Grid({ list }: { list: Player[] }) {
return (
  <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
    {list.map((p) => (
      <li key={p.id}>
        <Link href={`/jogadores/${p.id}`} className="card flex h-full flex-col items-center gap-1 p-2 text-center hover:border-neon">
          <PlayerPhoto p={p} size={72} />
          <b className="line-clamp-2 text-sm leading-tight">{p.name}</b>
          <span className="text-[11px] text-mute">{p.pos} · {p.nationality}</span>
        </Link>
      </li>
    ))}
  </ul>
);
}

export default function ClubProfile({ id }: { id: string }) {
  const { db, error } = useDB();
  if (error) return <p className="card p-6 text-bad">{error}</p>;
  if (!db) return <Loading />;
  const c = db.clubById.get(id);
  if (!c) return <p className="card mt-6 p-6">Clube não encontrado. <Link className="text-neon underline" href="/clubes">Voltar</Link></p>;
  const players = c.players.map((pid) => db.byId.get(pid)).filter((p): p is NonNullable<typeof p> => !!p).sort((a, b) => b.fame - a.fame);
  const current = players.filter((p) => p.active && p.clubId === c.id);
  const former = players.filter((p) => !(p.active && p.clubId === c.id));
  return (
    <div className="space-y-6 pt-6">
      <Link href="/clubes" className="text-sm font-semibold text-mute hover:text-neon">← Biblioteca de clubes</Link>
      <section className="card flex flex-wrap items-center gap-5 p-6">
        <Crest c={c} size={96} />
        <div>
          <h1 className="h-display text-6xl leading-none">{c.name}</h1>
          <p className="mt-1 text-mute">{[c.country, c.league, c.stadium && `Estádio: ${c.stadium}`, c.founded && `Fundado em ${c.founded}`].filter(Boolean).join(' · ')}</p>
          {c.credit && <p className="mt-1 text-[11px] text-dim">Escudo: {c.credit.author} · {c.credit.license} · <a className="underline" href={c.credit.source} target="_blank" rel="noopener noreferrer">Commons</a></p>}
          <p className="mt-1 text-[11px] text-dim">Dados: <a className="underline" href={`https://www.wikidata.org/wiki/${c.id}`} target="_blank" rel="noopener noreferrer">Wikidata {c.id}</a></p>
        </div>
      </section>
      {current.length > 0 && (<section><h2 className="h-display mb-3 text-3xl">Elenco atual no banco ({current.length})</h2><Grid list={current} /></section>)}
      <section><h2 className="h-display mb-3 text-3xl">Já jogaram aqui ({former.length})</h2><Grid list={former} /></section>
    </div>
  );
}
