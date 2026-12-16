'use client';

import { useEffect, useState } from 'react';
import { SOLO_GAMES, gameBySlug } from '@/lib/games';
import { displayName, periodScores, useMounted, useProfile } from '@/lib/profile';
import { remoteEnabled, topScores, type ScoreRow } from '@/lib/remote';
import { todayKey } from '@/lib/text';

const PERIODS = [
  { id: 'dia', label: 'Hoje' },
  { id: 'semana', label: 'Semana' },
  { id: 'mes', label: 'Mês' },
  { id: 'geral', label: 'Geral' },
] as const;
type Period = (typeof PERIODS)[number]['id'];

function since(p: Period) {
  if (p === 'geral') return undefined;
  if (p === 'dia') return todayKey() + 'T00:00:00';
  return new Date(Date.now() - (p === 'semana' ? 7 : 30) * 864e5).toISOString();
}

export default function RankingPage() {
  const p = useProfile();
  const mounted = useMounted();
  const [period, setPeriod] = useState<Period>('semana');
  const [game, setGame] = useState('');
  const [rows, setRows] = useState<ScoreRow[] | null>(null);
  const [err, setErr] = useState('');
  const online = remoteEnabled();

  useEffect(() => {
    if (!online) return;
    let alive = true;
    topScores({ game: game || undefined, since: since(period), limit: 50 })
      .then((r) => { if (alive) { setRows(r); setErr(''); } })
      .catch((e) => alive && setErr(String(e.message || e)));
    return () => { alive = false; };
  }, [online, period, game]);

  const mine = mounted ? periodScores(p, period) : { total: 0, games: 0, wins: 0 };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {PERIODS.map((x) => <button key={x.id} className={x.id === period ? 'chip chip-on' : 'chip'} aria-pressed={x.id === period} onClick={() => setPeriod(x.id)}>{x.label}</button>)}
        <select className="input ml-auto w-auto" value={game} onChange={(e) => setGame(e.target.value)} aria-label="Jogo">
          <option value="">Todos os jogos</option>
          {SOLO_GAMES.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}
        </select>
      </div>

      <section className="card grid grid-cols-3 gap-3 p-5">
        <p className="col-span-3 text-sm text-mute">Você ({mounted ? displayName(p) : 'Visitante'}) no período</p>
        {[['Pontos', mine.total], ['Partidas', mine.games], ['Vitórias', mine.wins]].map(([l, v]) => (
          <div key={l}><div className="text-xs font-bold uppercase text-mute">{l}</div><div className="h-display text-4xl text-gold">{v}</div></div>
        ))}
      </section>

      <section className="card p-5">
        <h2 className="h-display mb-3 text-3xl">Ranking global</h2>
        {!online && (
          <div className="rounded-xl border border-gold/40 bg-gold/10 p-4 text-sm">
            <b className="text-gold">Ranking global ainda não está ligado.</b> Para ativar: crie um projeto no Supabase, rode <code>supabase/schema.sql</code> e defina <code>NEXT_PUBLIC_SUPABASE_URL</code> e <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (veja o README). Enquanto isso, seus pontos ficam salvos neste aparelho e aparecem acima.
          </div>
        )}
        {online && err && <p className="text-bad">Erro ao carregar: {err}</p>}
        {online && !err && rows === null && <p className="text-mute">Carregando…</p>}
        {online && rows && rows.length === 0 && <p className="text-mute">Ninguém pontuou neste período ainda. Seja o primeiro!</p>}
        {online && rows && rows.length > 0 && (
          <ol className="space-y-1">
            {rows.map((r, i) => (
              <li key={i} className={`flex items-center gap-3 rounded-lg px-3 py-2 ${r.player_id === p.id ? 'bg-neon/15' : 'bg-turf'}`}>
                <span className={`h-display w-8 text-2xl ${i < 3 ? 'text-gold' : 'text-mute'}`}>{i + 1}</span>
                <b className="flex-1 truncate">{r.nick}</b>
                <span className="hidden text-sm text-mute sm:inline">{gameBySlug(r.game)?.name ?? r.game}</span>
                <b className="text-neon">{r.score}</b>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
