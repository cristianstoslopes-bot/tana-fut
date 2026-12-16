'use client';

import Link from 'next/link';
import { POS_LABEL, tanaIndex, useDB } from '@/lib/data';
import { awardLabels } from '@/lib/criteria';
import { ageFrom, fmtDate } from '@/lib/text';
import PlayerPhoto from './PlayerPhoto';
import { Loading } from './kit';
import ReportButton from './ReportButton';

export default function PlayerProfile({ id }: { id: string }) {
  const { db, error } = useDB();
  if (error) return <p className="card p-6 text-bad">{error}</p>;
  if (!db) return <Loading />;
  const p = db.byId.get(id);
  if (!p) return <p className="card mt-6 p-6">Jogador não encontrado. <Link className="text-neon underline" href="/jogadores">Voltar à biblioteca</Link></p>;
  const age = ageFrom(p.birth, p.death);
  const facts: [string, React.ReactNode][] = [
    ['Nascimento', p.birth ? `${fmtDate(p.birth)}${age !== undefined && !p.death ? ` (${age} anos)` : ''}` : '—'],
    ...(p.death ? [['Morte', fmtDate(p.death)] as [string, React.ReactNode]] : []),
    ['Nacionalidade', p.nationality],
    ['Posição', `${POS_LABEL[p.pos]}${p.posDetail ? ` (${p.posDetail})` : ''}`],
    ['Altura', p.height ? `${(p.height / 100).toFixed(2).replace('.', ',')} m` : '—'],
    ['Pé', p.foot || '—'],
    ['Clube atual', p.active && p.club ? <Link className="text-neon underline" href={`/clubes/${p.clubId}`}>{p.club}</Link> : 'Sem clube registrado / aposentado'],
    ['Seleção', p.national ? `${p.national.team}${p.national.apps ? ` · ${p.national.apps} jogos, ${p.national.goals ?? 0} gols` : ''}` : '—'],
  ];
  const awards = awardLabels(p);
  return (
    <div className="space-y-6 pt-6">
      <Link href="/jogadores" className="text-sm font-semibold text-mute hover:text-neon">← Biblioteca de jogadores</Link>
      <section className="card grid gap-6 p-6 md:grid-cols-[auto_1fr]">
        <div className="flex flex-col items-center gap-2">
          <PlayerPhoto p={p} size={220} rounded="rounded-2xl" />
          {p.credit ? (
            <p className="max-w-[220px] text-center text-[11px] text-dim">
              Foto: {p.credit.author} · {p.credit.license}{p.credit.edit ? ` · ${p.credit.edit}` : ""} · <a className="underline" href={p.credit.source} target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>
            </p>
          ) : <p className="max-w-[220px] text-center text-[11px] text-dim">Sem foto de licença livre disponível.</p>}
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip">{p.pos}</span>
            <span className="chip">{p.region}</span>
            {p.active && <span className="chip border-neon/50 text-neon">Em atividade</span>}
            <span className="chip border-gold/50 text-gold" title="Índice de jogo calculado pela relevância (artigos na Wikipédia e prêmios). Não é nota oficial.">Índice TANA {tanaIndex(p)}</span>
          </div>
          <h1 className="h-display mt-2 text-6xl leading-none">{p.name}</h1>
          {p.fullName && p.fullName !== p.name && <p className="text-mute">{p.fullName}</p>}
          <p className="mt-3 max-w-2xl text-[15px] text-[#cfe0d6]">{p.bio}</p>
          <dl className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {facts.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-line py-1.5 text-sm">
                <dt className="text-mute">{k}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <div className="grid gap-6 md:grid-cols-[1.4fr_1fr]">
        <section className="card p-5">
          <h2 className="h-display mb-3 text-3xl">Carreira em clubes</h2>
          <ol className="space-y-1.5">
            {p.clubs.map((c, i) => (
              <li key={i} className="flex items-center justify-between gap-2 rounded-lg bg-turf px-3 py-2 text-sm">
                <Link href={`/clubes/${c.clubId}`} className="font-semibold hover:text-neon">{c.club}</Link>
                <span className="text-right text-mute">
                  {c.from ?? '?'}–{c.to ?? (p.active && i === p.clubs.length - 1 ? 'hoje' : '?')}
                  {c.apps ? ` · ${c.apps} j, ${c.goals ?? 0} g` : ''}
                </span>
              </li>
            ))}
          </ol>
        </section>
        <section className="card p-5">
          <h2 className="h-display mb-3 text-3xl">Prêmios</h2>
          {p.awards.length ? (
            <ul className="space-y-1 text-sm">
              {p.awards.map((a) => <li key={a} className={awards.some((x) => a.toLowerCase().includes(x.toLowerCase().split(' ')[0])) ? 'text-gold' : ''}>• {a}</li>)}
            </ul>
          ) : <p className="text-sm text-mute">Nenhum prêmio individual registrado na Wikidata.</p>}
          <p className="mt-4 text-xs text-dim">Fonte: <a className="underline" href={`https://www.wikidata.org/wiki/${p.id}`} target="_blank" rel="noopener noreferrer">Wikidata {p.id}</a> (CC0). Viu algo errado?</p>
          <ReportButton target={`jogador:${p.id}:${p.name}`} />
        </section>
      </div>
    </div>
  );
}
