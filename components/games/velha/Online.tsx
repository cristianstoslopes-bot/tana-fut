'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { DB } from '@/lib/data';
import { makeRng, type Rng } from '@/lib/rng';
import type { Player } from '@/lib/types';
import { connectRoom, newRoomCode, type Msg, type Transport } from '@/lib/realtime';
import { displayName, useProfile } from '@/lib/profile';
import { applyMove, cellBlock, giveUp, newVState, passTurn, type Roubo, type VState, type VelhaOpts } from '@/lib/velha';
import type { GameProps } from '../types';
import type { VelhaSettings } from '../JogoDaVelha';
import VelhaBoard, { VelhaTop } from './Board';
import VelhaAnswer from './Answer';
import { BUILD_ORDER, GridBuilder, SuspPick, gridFrom } from './Setup';

/** Estado da sala online (o anfitrião é a fonte da verdade e transmite tudo). */
interface RoomV {
  v: number;
  opts: VelhaOpts;
  rules: { roubo: Roubo; builder: boolean; susp: boolean; mc: boolean };
  players: [{ id: string; nick: string } | null, { id: string; nick: string } | null];
  phase: 'wait' | 'build' | 'susp' | 'play';
  picks: string[];
  first: 0 | 1;
  suspDone: [boolean, boolean];
  /** suspSel[j]: escolhidos pelo jogador j (proibidos para o outro). */
  suspSel: [string[], string[]];
  game: VState | null;
  series: [number, number];
}
type Act = { k: 'build'; key: string } | { k: 'susp'; ids: string[] } | { k: 'move'; cell: number; pid: string } | { k: 'pass' } | { k: 'giveup' } | { k: 'rematch' };

function tabId() {
  try {
    let t = sessionStorage.getItem('tanafut_tab');
    if (!t) {
      t = Math.random().toString(36).slice(2, 8);
      sessionStorage.setItem('tanafut_tab', t);
    }
    return t;
  } catch {
    return Math.random().toString(36).slice(2, 8);
  }
}

const names = (r: RoomV): [string, string] => [r.players[0]?.nick ?? 'Anfitrião', r.players[1]?.nick ?? 'Convidado'];

/**
 * Jogo da Velha online: o anfitrião cria a sala e manda o link; o convidado entra pelo link.
 * Funciona entre aparelhos com o Supabase configurado; sem ele, só entre abas do mesmo navegador.
 */
export default function VelhaOnline({ db, rng, cfg, opts, join, onFinish, onBack }: { db: DB; rng: Rng; cfg: VelhaSettings; opts: VelhaOpts; join?: string; onFinish: GameProps['onFinish']; onBack: () => void }) {
  const profile = useProfile();
  const [me] = useState(() => `${profile.id}:${tabId()}`);
  const nick = displayName(profile);
  const [code] = useState(() => join ?? newRoomCode());
  const host = !join;
  const [room, setRoom] = useState<RoomV | null>(() =>
    host
      ? { v: 1, opts, rules: { roubo: cfg.roubo, builder: cfg.builder, susp: cfg.susp, mc: cfg.mc }, players: [{ id: me, nick }, null], phase: 'wait', picks: [], first: 0, suspDone: [false, false], suspSel: [[], []], game: null, series: [0, 0] }
      : null,
  );
  const roomRef = useRef(room);
  const tr = useRef<Transport | null>(null);
  const [kind, setKind] = useState<'online' | 'local' | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [flash, setFlash] = useState('');
  const [copied, setCopied] = useState(false);
  const lastHost = useRef(0);
  const [hostGone, setHostGone] = useState(false);

  /** Anfitrião: começa o jogo de verdade (grade pronta e suspensões feitas). */
  const startGame = useCallback(
    (r: RoomV) => {
      const g = gridFrom(db, r.opts, rng, r.rules.builder ? r.picks : undefined);
      const st = newVState(g, names(r), r.rules.roubo, r.first);
      st.susp = [r.suspSel[1], r.suspSel[0]];
      r.game = st;
      r.phase = 'play';
    },
    [db, rng],
  );

  const afterJoin = useCallback(
    (r: RoomV) => {
      if (r.rules.builder) r.phase = 'build';
      else if (r.rules.susp) r.phase = 'susp';
      else startGame(r);
    },
    [startGame],
  );

  /** Anfitrião aplica uma ação de um dos dois jogadores. */
  const applyAct = useCallback(
    (r: RoomV, who: 0 | 1, a: Act) => {
      if (a.k === 'build' && r.phase === 'build') {
        const k = r.picks.length;
        if ((k + r.first) % 2 !== who || k >= 6) return;
        r.picks.push(a.key);
        if (r.picks.length === 6) {
          if (r.rules.susp) r.phase = 'susp';
          else startGame(r);
        }
      } else if (a.k === 'susp' && r.phase === 'susp') {
        r.suspSel[who] = a.ids.slice(0, 3);
        r.suspDone[who] = true;
        if (r.suspDone[0] && r.suspDone[1]) startGame(r);
      } else if (r.game && r.phase === 'play') {
        const before = r.game.winner;
        if (a.k === 'move') applyMove(db, r.game, who, a.cell, a.pid);
        else if (a.k === 'pass') passTurn(r.game, who);
        else if (a.k === 'giveup') giveUp(r.game, who);
        else if (a.k === 'rematch' && who === 0 && r.game.winner !== null) {
          r.first = r.first ? 0 : 1;
          r.picks = [];
          r.suspDone = [false, false];
          r.suspSel = [[], []];
          r.game = null;
          afterJoin(r);
          return;
        }
        const w = r.game.winner;
        if (before === null && (w === 0 || w === 1)) r.series[w]++;
      }
    },
    [db, startGame, afterJoin],
  );

  const commit = useCallback((fn: (r: RoomV) => void) => {
    const cur = roomRef.current;
    if (!cur) return;
    const next = structuredClone(cur);
    fn(next);
    next.v++;
    roomRef.current = next;
    setRoom(next);
    tr.current?.send({ t: 'state', r: next });
  }, []);

  useEffect(() => {
    const t = connectRoom(
      `velha-${code}`,
      (m: Msg) => {
        if (host) {
          if (m.t === 'hello') {
            const id = String(m.id),
              nk = String(m.nick).slice(0, 20) || 'Convidado';
            commit((r) => {
              if (!r.players[1] || r.players[1].id === id) {
                const fresh = !r.players[1];
                r.players[1] = { id, nick: nk };
                if (r.game) r.game.names = names(r);
                if (fresh && r.phase === 'wait') afterJoin(r);
              }
            });
          } else if (m.t === 'act') {
            const cur = roomRef.current;
            if (!cur || cur.players[1]?.id !== m.id) return;
            commit((r) => applyAct(r, 1, m.a as Act));
          }
        } else if (m.t === 'state') {
          const r = m.r as RoomV;
          lastHost.current = Date.now();
          setHostGone(false);
          if (!roomRef.current || r.v >= roomRef.current.v) {
            roomRef.current = r;
            setRoom(r);
          }
        }
      },
      () => {
        if (!host) t.send({ t: 'hello', id: me, nick });
        else t.send({ t: 'state', r: roomRef.current });
      },
    );
    tr.current = t;
    setKind(t.kind);
    // anfitrião repete o estado (quem entra depois sincroniza); convidado repete o "oi" até ser aceito
    const iv = setInterval(() => {
      if (host) t.send({ t: 'state', r: roomRef.current });
      else {
        const r = roomRef.current;
        if (!r || r.players[1]?.id !== me) t.send({ t: 'hello', id: me, nick });
        if (lastHost.current && Date.now() - lastHost.current > 9000) setHostGone(true);
      }
    }, 2000);
    return () => {
      clearInterval(iv);
      t.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, host]);

  const send = (a: Act) => {
    if (host) commit((r) => applyAct(r, 0, a));
    else tr.current?.send({ t: 'act', id: me, a });
  };

  const link = typeof location !== 'undefined' ? `${location.origin}/jogos/grade?sala=${code}` : '';

  if (!room)
    return (
      <div className="card mx-auto max-w-md space-y-2 p-6 text-center">
        <p className="h-display text-3xl">Entrando na sala {code}…</p>
        <p className="text-sm text-mute">Esperando o anfitrião responder.</p>
        <button className="btn-ghost w-full" onClick={onBack}>
          Voltar
        </button>
      </div>
    );

  const myIdx: 0 | 1 | null = room.players[0]?.id === me ? 0 : room.players[1]?.id === me ? 1 : null;
  const nm = names(room);

  if (myIdx === null)
    return (
      <div className="card mx-auto max-w-md space-y-2 p-6 text-center">
        <p className="h-display text-3xl">Sala cheia</p>
        <p className="text-sm text-mute">Esta partida já tem dois jogadores.</p>
        <button className="btn-ghost w-full" onClick={onBack}>
          Voltar
        </button>
      </div>
    );

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span>
        Sala <b className="tracking-widest text-neon">{code}</b> · {kind === 'local' ? 'modo local (só abas deste navegador)' : 'online'}
      </span>
      {hostGone && <span className="font-bold text-bad">O anfitrião saiu ou caiu.</span>}
    </div>
  );

  if (room.phase === 'wait')
    return (
      <div className="mx-auto max-w-md space-y-3">
        {header}
        <div className="card space-y-3 p-6 text-center">
          <p className="h-display text-3xl">Chame um amigo</p>
          <p className="text-sm text-mute">Mande o link. Quando ele abrir, a partida começa.</p>
          <input readOnly className="input w-full text-center text-sm" value={link} onFocus={(e) => e.currentTarget.select()} />
          <div className="grid grid-cols-2 gap-2">
            <button
              className="btn-neon"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  setCopied(true);
                } catch {}
              }}
            >
              {copied ? 'Copiado!' : 'Copiar link'}
            </button>
            <a className="btn-gold text-center" href={`https://wa.me/?text=${encodeURIComponent(`Bora um Jogo da Velha da bola no TANA FUT? ${link}`)}`} target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>
          </div>
          {kind === 'local' && <p className="text-xs text-dim">Sem servidor de salas configurado: abra o link em outra aba deste navegador para testar.</p>}
        </div>
        <button className="btn-ghost w-full" onClick={onBack}>
          Cancelar
        </button>
      </div>
    );

  if (room.phase === 'build')
    return (
      <div className="mx-auto max-w-xl space-y-3">
        {header}
        <GridBuilder db={db} opts={room.opts} rng={makeRng(`${code}:${room.first}:${room.picks.join('|')}`)} names={nm} picks={room.picks} chooserOf={(k) => ((k + room.first) % 2) as 0 | 1} canChoose={(k) => (k + room.first) % 2 === myIdx} onPick={(key) => send({ k: 'build', key })} />
        <p className="text-center text-xs text-dim">Ordem: {BUILD_ORDER.map((a) => (a === 'col' ? 'coluna' : 'linha')).join(', ')}.</p>
      </div>
    );

  if (room.phase === 'susp')
    return (
      <div className="mx-auto max-w-xl space-y-3">
        {header}
        {room.suspDone[myIdx] ? (
          <p className="card p-6 text-center font-bold">Esperando {nm[myIdx ? 0 : 1]} escolher as suspensões…</p>
        ) : (
          <SuspPick db={db} title="Suas suspensões" hint={`Escolha até 3 jogadores que ${nm[myIdx ? 0 : 1]} não poderá usar nesta grade.`} onDone={(ids) => send({ k: 'susp', ids })} />
        )}
      </div>
    );

  const vs = room.game!;
  const myTurn = vs.turn === myIdx && vs.winner === null;
  const answer = (p: Player) => {
    if (sel === null) return;
    const block = cellBlock(vs, myIdx, sel);
    if (block) return setFlash(block);
    if (vs.cells[sel]?.pid === p.id) return setFlash(`Para roubar, diga um jogador diferente de ${p.name}.`);
    setFlash('');
    send({ k: 'move', cell: sel, pid: p.id });
    setSel(null);
  };
  return (
    <div className="mx-auto max-w-xl space-y-3">
      {header}
      <VelhaTop s={vs} series={room.series} me={myIdx} />
      <VelhaBoard db={db} s={vs} sel={sel} canPick={(i) => myTurn && !cellBlock(vs, myIdx, i)} onCell={(i) => setSel(i)} />
      <p className="min-h-6 text-center text-sm text-mute" aria-live="polite">
        {flash || vs.msg}
      </p>
      {vs.winner === null ? (
        <>
          <VelhaAnswer db={db} s={vs} sel={myTurn ? sel : null} mc={room.rules.mc} opts={room.opts} rng={rng} who={myIdx} onAnswer={answer} disabled={!myTurn} />
          {myTurn && (
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-ghost" onClick={() => (setSel(null), send({ k: 'pass' }))}>
                Passar a vez
              </button>
              <button className="btn-ghost" onClick={() => send({ k: 'giveup' })}>
                Desistir
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="card space-y-2 p-4 text-center">
          <p className="h-display text-3xl">{vs.winner === 'velha' ? 'Deu velha!' : vs.winner === myIdx ? 'Você venceu!' : `${nm[vs.winner]} venceu!`}</p>
          <div className="grid grid-cols-2 gap-2">
            {host ? (
              <button className="btn-neon" onClick={() => send({ k: 'rematch' })}>
                Revanche
              </button>
            ) : (
              <p className="self-center text-sm text-mute">O anfitrião pode chamar a revanche.</p>
            )}
            <button
              className="btn-ghost"
              onClick={() =>
                onFinish({
                  score: room.series[myIdx] * 150,
                  correct: room.series[myIdx],
                  total: room.series[0] + room.series[1] || 1,
                  won: room.series[myIdx] > room.series[myIdx ? 0 : 1],
                  summary: `${nm[0]} ${room.series[0]} × ${room.series[1]} ${nm[1]} (online)`,
                })
              }
            >
              Sair
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
