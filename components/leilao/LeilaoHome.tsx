'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useDB } from '@/lib/data';
import { POOLS, poolPlayers, type PoolId } from '@/lib/leilao';
import { lobbyChannel, markHost, newRoomCode, validCode, type OpenRoom } from '@/lib/realtime';
import { remoteEnabled } from '@/lib/remote';
import { setNick, useMounted, useProfile } from '@/lib/profile';
import PlayerPhoto from '../PlayerPhoto';
import AdSlot from '../AdSlot';
import ComoJogar from './ComoJogar';

export default function LeilaoHome() {
  const router = useRouter();
  const { db } = useDB();
  const p = useProfile();
  const mounted = useMounted();
  const [nick, setN] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [rooms, setRooms] = useState<Record<string, OpenRoom>>({});
  const [now, setNow] = useState(0);
  const value = nick ?? (mounted ? p.nick : '');
  const okNick = /^[\p{L}\p{N} _.-]{3,20}$/u.test(value.trim());
  const online = mounted && remoteEnabled();

  useEffect(() => {
    const ch = lobbyChannel((r) => setRooms((x) => ({ ...x, [r.code]: r })));
    const id = setInterval(() => setNow(Date.now()), 2000);
    return () => {
      ch?.close();
      clearInterval(id);
    };
  }, []);

  const pools = useMemo(() => (db ? POOLS.map((x) => ({ ...x, players: poolPlayers(db, x.id) })) : []), [db]);
  const open = Object.values(rooms).filter((r) => now - r.at < 12000 && r.n < r.max);

  const go = (pool: PoolId, bots: boolean) => {
    if (!okNick) return document.getElementById('apelido')?.focus();
    if (value.trim() !== p.nick) setNick(value.trim());
    const c = newRoomCode();
    markHost(c);
    router.push(`/leilao/sala/${c}?liga=${pool}${bots ? '&bots=1' : ''}`);
  };
  const join = (c: string) => {
    if (!okNick || !validCode(c)) return document.getElementById('apelido')?.focus();
    if (value.trim() !== p.nick) setNick(value.trim());
    router.push(`/leilao/sala/${c}`);
  };

  return (
    <div className="space-y-8">
      <div className="grid gap-4 md:grid-cols-[1fr_auto]">
        <label className="card block p-5">
          <span className="text-sm font-bold text-mute">Seu nome de técnico</span>
          <input id="apelido" className="input mt-2 w-full" value={value} maxLength={20} onChange={(e) => setN(e.target.value)} placeholder="3 a 20 letras" />
          {!okNick && value.length > 0 && <span className="mt-1 block text-xs text-bad">Use de 3 a 20 letras, números, espaço, ponto ou hífen.</span>}
        </label>
        <form
          className="card flex items-end gap-2 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            join(code.trim().toUpperCase());
          }}
        >
          <label className="block">
            <span className="text-sm font-bold text-mute">Tem um código?</span>
            <input className="input mt-2 w-36 uppercase tracking-widest" value={code} maxLength={5} onChange={(e) => setCode(e.target.value)} placeholder="ABCDE" />
          </label>
          <button className="btn-neon" disabled={!validCode(code.trim().toUpperCase())}>
            Entrar
          </button>
        </form>
      </div>

      {mounted && !online && (
        <p className="rounded-2xl border border-gold/40 bg-gold/10 p-4 text-sm">
          <b className="text-gold">Modo local:</b> sem Supabase configurado, as salas só funcionam entre abas deste navegador. Treinar contra bots funciona normalmente.
        </p>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        {pools.map((x) => (
          <section key={x.id} className={`relative overflow-hidden rounded-3xl bg-gradient-to-br p-6 shadow-xl ${x.tone}`}>
            <h2 className="h-display text-4xl">{x.name}</h2>
            <p className="mt-1 max-w-md text-sm opacity-90">
              {x.desc} {x.players.length} jogadores. Time de 5 ou de 11.
            </p>
            <div className="mt-4 flex items-center gap-3">
              <div className="flex -space-x-3">
                {x.players.filter((pl) => pl.photo).slice(0, 5).map((pl) => (
                  <PlayerPhoto key={pl.id} p={pl} size={44} rounded="rounded-full" className="ring-2 ring-white" />
                ))}
              </div>
              {x.players[0] && (
                <span className="text-sm font-semibold opacity-90">
                  {x.players[0].name} e mais {x.players.length - 1}
                </span>
              )}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button className="rounded-xl bg-gold px-5 py-3 font-extrabold text-[#1a1300] shadow hover:brightness-110" onClick={() => go(x.id, false)}>
                Criar sala
              </button>
              <button className="rounded-xl border-2 border-current/40 px-5 py-3 font-bold hover:bg-white/10" onClick={() => go(x.id, true)}>
                Treinar contra bots
              </button>
            </div>
          </section>
        ))}
        {!db && <p className="text-mute">Carregando jogadores…</p>}
      </div>

      <section className="space-y-3">
        <h2 className="h-display text-4xl">Salas abertas agora</h2>
        {!online ? (
          <p className="text-sm text-mute">A lista de salas públicas aparece quando o Supabase Realtime está configurado.</p>
        ) : open.length === 0 ? (
          <p className="card p-5 text-sm text-mute">Nenhuma sala pública aberta neste momento. Crie uma e mande o link no grupo!</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {open.map((r) => (
              <button key={r.code} onClick={() => join(r.code)} className="card flex items-center gap-3 p-4 text-left hover:border-neon">
                <span className="chip chip-on shrink-0">{POOLS.find((x) => x.id === r.pool)?.name ?? r.pool}</span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate">Sala de {r.host}</b>
                  <span className="text-xs text-mute">{r.desc}</span>
                </span>
                <span className="text-right">
                  <b className="block">
                    {r.n}/{r.max}
                  </b>
                  <span className="text-xs text-mute">{r.max - r.n} vagas</span>
                </span>
                <span className="font-bold text-neon">Entrar →</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <ComoJogar open />

      <AdSlot format="banner" />

      <section className="grid gap-8 md:grid-cols-2">
        <div className="space-y-3 text-mute">
          <h2 className="h-display text-3xl text-ink">Leilão de futebol para jogar com a galera</h2>
          <p>
            Cada técnico começa com <b className="text-ink">R$ 100</b>. Os jogadores vão a leilão um por um, ao vivo, com dez segundos no relógio: quem dá o maior lance leva. Fechados os elencos, começa o campeonato simulado,
            com formação, postura e estilo do time na sua mão.
          </p>
          <p>Funciona no celular e no computador, em salas de 2 a 16 técnicos. Crie a sala, mande o link e comece. Se a galera não apareceu, complete com bots.</p>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {[
              ['R$ 100', 'por técnico; o que sobra não vale nada'],
              ['5 ou 11', 'jogadores em campo'],
              ['3 formatos', 'pontos corridos, mata-mata ou os dois'],
              ['10 segundos', 'por jogador; cada lance garante 3 s'],
            ].map(([a, b]) => (
              <div key={a} className="card p-3">
                <b className="text-neon">{a}</b>
                <span className="block text-xs">{b}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <h2 className="h-display text-3xl">Perguntas frequentes</h2>
          {[
            ['Precisa de cadastro?', 'Não. Escolha um nome de técnico e jogue no navegador.'],
            ['Quantas pessoas podem jogar?', 'De 2 a 16 técnicos por sala, contando bots.'],
            ['E se eu ficar sem dinheiro?', 'Você sempre precisa guardar R$ 1 por vaga que falta. Vaga que sobrar no fim é completada de graça com quem não foi vendido.'],
            ['Como funciona o campeonato?', 'O líder escolhe pontos corridos, mata-mata ou os dois. Os jogos da rodada são ao mesmo tempo, minuto a minuto, e você muda a tática durante a partida. Empate no mata-mata vai para os pênaltis. A força do time vem da nota dos jogadores, de cada um jogar na sua posição, da química (mesma seleção ou clube), da postura e do estilo.'],
            ['O Índice TANA é a nota oficial?', 'Não. É um índice do jogo, calculado pela fama (artigos na Wikipédia) e pelos prêmios de cada jogador.'],
          ].map(([q, a]) => (
            <details key={q} className="card p-4">
              <summary className="cursor-pointer font-bold">{q}</summary>
              <p className="mt-2 text-sm text-mute">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
