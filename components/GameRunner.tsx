'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { gameBySlug } from '@/lib/games';
import { useDB } from '@/lib/data';
import { makeRng } from '@/lib/rng';
import { todayKey } from '@/lib/text';
import { dailyResult, displayName, saveMatch, type SaveOutcome, useMounted, useProfile } from '@/lib/profile';
import { sendReport, submitScore } from '@/lib/remote';
import { Loading } from './kit';
import type { GameResult } from './games/types';
import { GAME_COMPONENTS } from './games';

export default function GameRunner({ slug, daily: dailyRequested, challenge }: { slug: string; daily: boolean; challenge?: { seed: string; pts?: number } }) {
  const game = gameBySlug(slug)!;
  const { db, error } = useDB();
  const profile = useProfile();
  const mounted = useMounted();
  const [phase, setPhase] = useState<'intro' | 'play' | 'done'>('intro');
  const [daily, setDaily] = useState(dailyRequested && !!game.daily);
  const [seed, setSeed] = useState('');
  const [result, setResult] = useState<GameResult | null>(null);
  const [outcome, setOutcome] = useState<SaveOutcome | null>(null);
  const [remoteMsg, setRemoteMsg] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportText, setReportText] = useState('');
  const [copied, setCopied] = useState(false);
  const day = todayKey();
  const rng = useMemo(() => makeRng(seed || 'x'), [seed]);
  const already = mounted && daily ? dailyResult(profile, slug, day) : undefined;
  const Game = GAME_COMPONENTS[slug];

  // convite do Jogo da Velha online (/jogos/grade?sala=CODIGO): entra direto, sem a tela de regras
  useEffect(() => {
    if (slug !== 'grade' || !new URLSearchParams(location.search).get('sala')) return;
    const id = setTimeout(() => {
      setSeed(`gra${Date.now().toString(36)}`);
      setPhase('play');
    }, 0);
    return () => clearTimeout(id);
  }, [slug]);

  if (error) return <p className="card mt-8 p-6 text-red-300">Não foi possível carregar os dados: {error}</p>;
  if (!db || !Game) return <Loading />;

  const finish = (r: GameResult) => {
    setResult(r);
    setPhase('done');
    const o = saveMatch({ game: slug, score: r.score, correct: r.correct, total: r.total, won: r.won, daily });
    setOutcome(o);
    setRemoteMsg('');
    submitScore({ player_id: profile.id, nick: profile.nick, game: slug, score: r.score, daily, day }).then((x) =>
      setRemoteMsg(x.ok ? 'Pontuação enviada ao ranking global.' : x.reason || ''),
    );
  };

  const restart = (asDaily: boolean, fixed?: string) => {
    setDaily(asDaily);
    setSeed(fixed || (asDaily ? `${day}:${slug}` : `${slug.slice(0, 3)}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`));
    setResult(null);
    setOutcome(null);
    setPhase('play');
  };

  return (
    <div className="pt-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/jogos" className="text-sm font-semibold text-mute hover:text-neon">
            ← Todos os jogos
          </Link>
          <h1 className="h-display mt-1 text-5xl sm:text-6xl" style={{ color: game.accent }}>
            {game.name}
          </h1>
          <p className="text-mute">{daily ? `Desafio do Dia · ${day.split('-').reverse().join('/')}` : 'Modo treino · partida aleatória'}</p>
        </div>
        {phase === 'play' && (
          <button className="btn-ghost" onClick={() => setPhase('intro')}>
            Abandonar
          </button>
        )}
      </div>

      {phase === 'intro' && (
        <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
          <section className="card anim-rise p-6">
            <h2 className="h-display mb-3 text-3xl">Como jogar: passo a passo</h2>
            <ol className="space-y-2.5 text-[15px] text-[#d4e2d9]">
              {game.rules.map((r, i) => (
                <li key={r} className="flex gap-3">
                  <span className="h-display grid size-7 shrink-0 place-items-center rounded-md bg-neon text-lg text-black">{i + 1}</span>
                  <span>{r}</span>
                </li>
              ))}
            </ol>
          </section>
          <section className="card anim-rise flex flex-col gap-3 p-6">
            <h2 className="h-display text-3xl">Escolha o modo</h2>
            {challenge && (
              <button className="btn-gold min-h-14 justify-between text-left" onClick={() => restart(false, challenge.seed)}>
                <span>
                  Aceitar desafio
                  <span className="block text-xs font-semibold opacity-80">Mesma partida do seu amigo{challenge.pts !== undefined ? ` · ele fez ${challenge.pts} pts` : ''}</span>
                </span>
                <span>→</span>
              </button>
            )}
            {game.daily && (
              <button className="btn-gold min-h-14 justify-between text-left" onClick={() => restart(true)}>
                <span>
                  Desafio do Dia
                  <span className="block text-xs font-semibold opacity-80">Igual para todo mundo hoje{already ? ` · você fez ${already.score} pts em ${already.tries} tentativa(s)` : ''}</span>
                </span>
                <span>→</span>
              </button>
            )}
            <button className="btn-neon min-h-14 justify-between text-left" onClick={() => restart(false)}>
              <span>
                Treino
                <span className="block text-xs font-semibold opacity-80">Partida nova a cada vez</span>
              </span>
              <span>→</span>
            </button>
            {mounted && profile.best[slug] !== undefined && <p className="text-sm text-mute">Seu recorde: <b className="text-gold">{profile.best[slug]}</b> pts</p>}
            <p className="text-sm text-mute">Jogando como <b className="text-ink">{mounted ? displayName(profile) : 'Visitante'}</b>. <Link className="text-neon underline" href="/perfil">Mudar apelido</Link></p>
          </section>
        </div>
      )}

      {phase === 'play' && <Game key={seed} db={db} rng={rng} daily={daily} onFinish={finish} />}

      {phase === 'done' && result && (
        <section className="card anim-pop mx-auto max-w-2xl p-6 text-center">
          <p className="font-bold text-mute">{result.won ? 'Boa! Partida vencida.' : 'Fim de jogo'}</p>
          <p className="h-display mt-1 text-7xl text-gold">{result.score}</p>
          <p className="text-mute">pontos · {result.correct}/{result.total} acertos</p>
          <p className="mx-auto mt-3 max-w-md text-[15px]">{result.summary}</p>
          {outcome && (
            <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
              <span className="chip">+{outcome.xpGained} XP</span>
              {outcome.newBest && <span className="chip border-gold text-gold">Novo recorde!</span>}
              {outcome.levelUp && <span className="chip border-neon text-neon">Subiu de nível!</span>}
              {outcome.newAchievements.map((a) => (
                <span key={a.id} className="chip border-gold text-gold">Medalha: {a.name}</span>
              ))}
            </div>
          )}
          {result.lines && result.lines.length > 0 && (
            <ul className="mx-auto mt-4 max-w-lg space-y-1 text-left text-sm text-[#cfe0d6]">
              {result.lines.map((l, i) => (
                <li key={i} className="rounded-lg bg-turf px-3 py-2">{l}</li>
              ))}
            </ul>
          )}
          {remoteMsg && <p className="mt-3 text-xs text-dim">{remoteMsg}</p>}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button className="btn-neon" onClick={() => restart(false)}>Jogar de novo</button>
            {game.daily && !daily && <button className="btn-gold" onClick={() => restart(true)}>Desafio do Dia</button>}
            <button
              className="btn"
              onClick={async () => {
                const text = `TANA FUT · ${game.name}${daily ? ' · Desafio ' + day.split('-').reverse().join('/') : ''}\n${result.score} pts · ${result.correct}/${result.total} acertos`;
                try {
                  await navigator.clipboard.writeText(text);
                  setCopied(true);
                } catch {
                  setCopied(false);
                }
              }}
            >
              {copied ? 'Copiado!' : 'Copiar resultado'}
            </button>
            {!daily && (
              <button
                className="btn-gold"
                onClick={async () => {
                  const url = `${location.origin}/jogos/${slug}?desafio=${encodeURIComponent(seed)}&pts=${result.score}`;
                  const text = `Te desafio no ${game.name} do TANA FUT: fiz ${result.score} pts. Mesma partida aqui:`;
                  try {
                    if (navigator.share) await navigator.share({ title: 'TANA FUT', text, url });
                    else {
                      await navigator.clipboard.writeText(`${text} ${url}`);
                      setCopied(true);
                    }
                  } catch {}
                }}
              >
                Desafiar amigo
              </button>
            )}
            <Link className="btn-ghost" href="/jogos">Outros jogos</Link>
          </div>
          <div className="mt-5 border-t border-line pt-4 text-left">
            {!reportOpen ? (
              <button className="text-sm text-mute underline hover:text-neon" onClick={() => setReportOpen(true)}>Viu um dado errado? Reportar</button>
            ) : (
              <form
                className="flex flex-col gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!reportText.trim()) return;
                  await sendReport(`jogo:${slug}`, reportText);
                  setReportOpen(false);
                  setReportText('');
                  setRemoteMsg('Obrigado! Denúncia registrada para revisão no painel.');
                }}
              >
                <label className="text-sm font-semibold" htmlFor="rep">O que estava errado?</label>
                <textarea id="rep" className="input min-h-24 w-full py-3" maxLength={500} value={reportText} onChange={(e) => setReportText(e.target.value)} />
                <div className="flex gap-2"><button className="btn-neon">Enviar</button><button type="button" className="btn-ghost" onClick={() => setReportOpen(false)}>Cancelar</button></div>
              </form>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
