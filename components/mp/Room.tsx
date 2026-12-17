'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GAMES, gameBySlug } from '@/lib/games';
import { tanaIndex, useDB, type DB } from '@/lib/data';
import { questionSet, type MCQ } from '@/lib/questions';
import { makeRng, sample } from '@/lib/rng';
import { connectRoom, isHost, validCode, type Msg, type Transport } from '@/lib/realtime';
import { displayName, saveMatch, useMounted, useProfile } from '@/lib/profile';
import type { Player, Pos } from '@/lib/types';
import PlayerPhoto from '../PlayerPhoto';
import { Loading } from '../kit';
import DraftCup from './DraftCup';

/* ---------------- Estado da sala (o anfitrião é a fonte da verdade) ---------------- */
type Mode = 'mp-quiz' | 'mp-duelo' | 'mp-draft';
type Phase = 'lobby' | 'question' | 'reveal' | 'draft' | 'end';
interface RPlayer { nick: string; score: number; correct: number; online: boolean; spectator?: boolean }
interface RoomState {
  mode: Mode;
  phase: Phase;
  round: number; // incrementa a cada revanche
  players: Record<string, RPlayer>;
  host: string;
  // quiz / duelo
  qIndex: number;
  total: number;
  q?: Omit<MCQ, 'answer'> & { answer?: string };
  deadline: number; // horário do anfitrião (ms)
  answers: Record<string, { choice: string; at: number }>;
  winner?: string | null; // duelo: quem levou a pergunta
  // draft
  order: string[];
  turn: number;
  options: string[];
  picks: Record<string, string[]>;
  current?: string; // quem escolhe agora no draft
}

const MODE_LIST: Mode[] = ['mp-quiz', 'mp-duelo', 'mp-draft'];
const LIMITS: Record<Mode, { min: number; max: number }> = { 'mp-quiz': { min: 1, max: 8 }, 'mp-duelo': { min: 2, max: 2 }, 'mp-draft': { min: 2, max: 6 } };
const Q_TIME = { 'mp-quiz': 15, 'mp-duelo': 12 } as const;
const N_Q = { 'mp-quiz': 10, 'mp-duelo': 7 } as const;
const DRAFT_SLOTS: (Pos | 'CUR')[] = ['GOL', 'DEF', 'MEI', 'ATA', 'CUR'];
const DRAFT_TIME = 20;
const REVEAL_MS = 3000;

function draftChem(ps: Player[]) {
  let c = 0;
  for (let i = 0; i < ps.length; i++)
    for (let j = i + 1; j < ps.length; j++) {
      if (ps[i].nationality === ps[j].nationality) c += 2;
      if (ps[i].clubs.some((a) => ps[j].clubs.some((b) => b.clubId === a.clubId))) c += 2;
    }
  return Math.min(20, c);
}
export function draftScore(db: DB, ids: string[]) {
  const ps = ids.map((id) => db.byId.get(id)).filter(Boolean) as Player[];
  const force = ps.reduce((a, p) => a + tanaIndex(p), 0);
  const chem = draftChem(ps);
  return { force, chem, total: force + chem };
}
function draftOptions(db: DB, slot: Pos | 'CUR', taken: Set<string>) {
  const pool = db.famous.slice(0, 700).filter((p) => !taken.has(p.id) && (slot === 'CUR' || p.pos === slot));
  return sample(pool, 5).map((p) => p.id);
}

function blank(host: string, mode: Mode): RoomState {
  return { mode, phase: 'lobby', round: 0, players: {}, host, qIndex: 0, total: 0, deadline: 0, answers: {}, order: [], turn: 0, options: [], picks: {} };
}

/* ---------------- Componente ---------------- */
export default function Room({ code }: { code: string }) {
  const { db, error } = useDB();
  const mounted = useMounted();
  if (!validCode(code)) return <p className="card mt-8 p-6">Código de sala inválido. <Link className="text-neon underline" href="/multiplayer">Voltar</Link></p>;
  if (error) return <p className="card mt-8 p-6 text-bad">{error}</p>;
  if (!db || !mounted) return <Loading text="Entrando na sala…" />;
  return <RoomInner code={code} db={db} />;
}

function RoomInner({ code, db }: { code: string; db: DB }) {
  const sp = useSearchParams();
  const profile = useProfile();
  // id por aba: permite duas abas do mesmo navegador na mesma sala (modo local)
  const me = useRef(`${profile.id}:${tabId()}`).current;
  const myNick = displayName(profile);
  const host = useRef(isHost(code)).current;
  const initialMode = (MODE_LIST.includes(sp.get('modo') as Mode) ? sp.get('modo') : 'mp-quiz') as Mode;

  const [state, setState] = useState<RoomState | null>(null);
  const stateRef = useRef<RoomState | null>(null);
  const transport = useRef<Transport | null>(null);
  const offset = useRef(0); // horário local - horário do anfitrião
  const lastSeen = useRef<Record<string, number>>({});
  const lastHostMsg = useRef(Date.now());
  const answersFull = useRef<MCQ[]>([]); // anfitrião guarda as respostas
  const [kind, setKind] = useState<'online' | 'local' | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [hostGone, setHostGone] = useState(false);
  const saved = useRef<string>('');
  const lastPing = useRef(0);

  /* ---- anfitrião: aplica mudança e transmite ---- */
  const commit = useCallback((fn: (s: RoomState) => RoomState | void) => {
    const cur = stateRef.current;
    if (!cur) return;
    const draft: RoomState = structuredClone(cur);
    const next = fn(draft) || draft;
    stateRef.current = next;
    setState(next);
    transport.current?.send({ t: 'state', s: next, hostNow: Date.now() });
  }, []);

  /* ---- anfitrião: regras do jogo ---- */
  const startQuestion = useCallback(
    (s: RoomState, i: number) => {
      const full = answersFull.current[i];
      s.phase = 'question';
      s.qIndex = i;
      s.answers = {};
      s.winner = undefined;
      s.q = { ...full, answer: undefined };
      s.deadline = Date.now() + Q_TIME[s.mode as 'mp-quiz'] * 1000;
    },
    [],
  );

  const reveal = useCallback((s: RoomState) => {
    const full = answersFull.current[s.qIndex];
    s.phase = 'reveal';
    s.q = { ...s.q!, answer: full.answer, explain: full.explain };
    if (s.mode === 'mp-quiz') {
      const t0 = s.deadline - Q_TIME['mp-quiz'] * 1000;
      for (const [pid, a] of Object.entries(s.answers)) {
        const pl = s.players[pid];
        if (!pl || a.choice !== full.answer) continue;
        const frac = Math.max(0, 1 - (a.at - t0) / (Q_TIME['mp-quiz'] * 1000));
        pl.score += 50 + Math.round(frac * 50);
        pl.correct += 1;
      }
    }
    s.deadline = Date.now() + REVEAL_MS;
  }, []);

  const handleAnswer = useCallback(
    (pid: string, choice: string) => {
      commit((s) => {
        if (s.phase !== 'question' || s.answers[pid] || !s.players[pid] || s.players[pid].spectator) return;
        s.answers[pid] = { choice, at: Date.now() };
        if (s.mode === 'mp-duelo') {
          const full = answersFull.current[s.qIndex];
          const ids = Object.keys(s.players).filter((k) => !s.players[k].spectator);
          const rival = ids.find((k) => k !== pid);
          if (choice === full.answer) {
            s.players[pid].score += 1;
            s.players[pid].correct += 1;
            s.winner = pid;
          } else if (rival) {
            s.players[rival].score += 1;
            s.winner = rival;
          }
          reveal(s);
        } else {
          const active = Object.entries(s.players).filter(([, p]) => p.online && !p.spectator).map(([k]) => k);
          if (active.every((k) => s.answers[k])) reveal(s);
        }
      });
    },
    [commit, reveal],
  );

  const finishDraftTurn = useCallback(
    (s: RoomState, choice?: string) => {
      const pid = s.current!;
      const pickId = choice && s.options.includes(choice) ? choice : [...s.options].sort((a, b) => tanaIndex(db.byId.get(b)!) - tanaIndex(db.byId.get(a)!))[0];
      (s.picks[pid] ||= []).push(pickId);
      s.turn += 1;
      const n = s.order.length;
      if (s.turn >= n * DRAFT_SLOTS.length) {
        for (const id of s.order) if (s.players[id]) s.players[id].score = draftScore(db, s.picks[id] || []).total;
        s.phase = 'end';
        s.options = [];
        return;
      }
      const round = Math.floor(s.turn / n);
      const idx = s.turn % n;
      // ordem "cobra": ida e volta
      const next = round % 2 === 0 ? s.order[idx] : s.order[n - 1 - idx];
      const taken = new Set(Object.values(s.picks).flat());
      s.options = draftOptions(db, DRAFT_SLOTS[round], taken);
      s.deadline = Date.now() + DRAFT_TIME * 1000;
      s.current = next;
    },
    [db],
  );

  const handlePick = useCallback(
    (pid: string, choice: string) => {
      commit((s) => {
        if (s.phase !== 'draft' || currentDrafter(s) !== pid) return;
        finishDraftTurn(s, choice);
      });
    },
    [commit, finishDraftTurn],
  );

  const start = useCallback(() => {
    commit((s) => {
      const ids = Object.keys(s.players).filter((k) => s.players[k].online);
      const lim = LIMITS[s.mode];
      const playing = ids.slice(0, lim.max);
      for (const k of Object.keys(s.players)) {
        s.players[k].spectator = !playing.includes(k);
        s.players[k].score = 0;
        s.players[k].correct = 0;
      }
      s.round += 1;
      if (s.mode === 'mp-draft') {
        s.order = sample(playing, playing.length);
        s.picks = {};
        s.turn = 0;
        s.phase = 'draft';
        s.options = draftOptions(db, DRAFT_SLOTS[0], new Set());
        s.deadline = Date.now() + DRAFT_TIME * 1000;
        s.current = s.order[0];
      } else {
        const n = N_Q[s.mode];
        answersFull.current = questionSet(db, n, makeRng(`${code}:${s.round}:${Date.now()}`), { trivia: 0.4 });
        s.total = n;
        startQuestion(s, 0);
      }
    });
  }, [commit, db, code, startQuestion]);

  /* ---- conexão ---- */
  useEffect(() => {
    if (host) {
      const s = blank(me, initialMode);
      s.players[me] = { nick: myNick, score: 0, correct: 0, online: true };
      stateRef.current = s;
      setState(s);
    }
    const onMsg = (m: Msg) => {
      if (host) {
        if (m.t === 'hello') {
          const id = String(m.id);
          lastSeen.current[id] = Date.now();
          const cur = stateRef.current!;
          const known = cur.players[id];
          if (!known || !known.online || known.nick !== m.nick) {
            commit((s) => {
              const late = s.phase !== 'lobby';
              const lim = LIMITS[s.mode];
              const playingCount = Object.values(s.players).filter((p) => !p.spectator && p.online).length;
              s.players[id] = { ...(s.players[id] || { score: 0, correct: 0 }), nick: String(m.nick).slice(0, 20), online: true, spectator: s.players[id]?.spectator ?? (late && (s.mode !== 'mp-quiz' || playingCount >= lim.max)) };
            });
          } else transport.current?.send({ t: 'state', s: cur, hostNow: Date.now() });
        } else if (m.t === 'answer') handleAnswer(String(m.id), String(m.choice));
        else if (m.t === 'pick') handlePick(String(m.id), String(m.choice));
        else if (m.t === 'bye') {
          commit((s) => { if (s.players[String(m.id)]) s.players[String(m.id)].online = false; });
        }
      } else if (m.t === 'state') {
        lastHostMsg.current = Date.now();
        offset.current = Date.now() - Number(m.hostNow);
        stateRef.current = m.s as RoomState;
        setState(m.s as RoomState);
        setHostGone(false);
      } else if (m.t === 'closed') setHostGone(true);
    };
    const tr = connectRoom(code, onMsg, () => {
      if (!host) tr.send({ t: 'hello', id: me, nick: myNick });
    });
    transport.current = tr;
    setKind(tr.kind);
    const bye = () => tr.send(host ? { t: 'closed' } : { t: 'bye', id: me });
    window.addEventListener('beforeunload', bye);
    return () => {
      window.removeEventListener('beforeunload', bye);
      bye();
      tr.close();
      transport.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, host, me]);

  /* ---- relógio: heartbeat, timeouts e presença ---- */
  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (!host) {
        if (t - lastPing.current > 3000) {
          lastPing.current = t;
          transport.current?.send({ t: 'hello', id: me, nick: myNick });
        }
        if (t - lastHostMsg.current > 12000) setHostGone(true);
        return;
      }
      const s = stateRef.current;
      if (!s) return;
      // presença
      for (const [pid, p] of Object.entries(s.players)) {
        if (pid === me || !p.online) continue;
        if (t - (lastSeen.current[pid] || 0) > 10000) commit((x) => { x.players[pid].online = false; });
      }
      if (t - lastPing.current > 4000) {
        lastPing.current = t;
        transport.current?.send({ t: 'state', s, hostNow: t });
      }
      // tempo esgotado
      if (s.phase === 'question' && t >= s.deadline) commit((x) => reveal(x));
      else if (s.phase === 'reveal' && t >= s.deadline)
        commit((x) => {
          const scores = Object.values(x.players).filter((p) => !p.spectator).map((p) => p.score);
          const duelOver = x.mode === 'mp-duelo' && Math.max(0, ...scores) >= Math.ceil(N_Q['mp-duelo'] / 2 + 0.5);
          if (x.qIndex + 1 >= x.total || duelOver) x.phase = 'end';
          else startQuestion(x, x.qIndex + 1);
        });
      else if (s.phase === 'draft' && t >= s.deadline) commit((x) => finishDraftTurn(x));
    }, 250);
    return () => clearInterval(id);
  }, [host, me, myNick, commit, reveal, startQuestion, finishDraftTurn]);

  /* ---- salva no histórico ao terminar ---- */
  useEffect(() => {
    if (!state || state.phase !== 'end') return;
    const key = `${state.round}`;
    const mine = state.players[me];
    if (!mine || mine.spectator || saved.current === key) return;
    saved.current = key;
    const ranked = Object.entries(state.players).filter(([, p]) => !p.spectator).sort((a, b) => b[1].score - a[1].score);
    const won = ranked[0]?.[0] === me && (ranked.length < 2 || ranked[0][1].score > ranked[1][1].score);
    saveMatch({ game: state.mode, score: mine.score, correct: mine.correct, total: state.mode === 'mp-draft' ? DRAFT_SLOTS.length : state.total, won, daily: false });
  }, [state, me]);

  const send = (m: Msg) => {
    if (host) {
      if (m.t === 'answer') handleAnswer(me, String(m.choice));
      if (m.t === 'pick') handlePick(me, String(m.choice));
    } else transport.current?.send(m);
  };

  /* ---------------- UI ---------------- */
  const link = typeof window !== 'undefined' ? `${location.origin}/multiplayer/sala/${code}` : '';
  const share = async () => {
    const text = `Bora jogar TANA FUT? Sala ${code}: ${link}`;
    try {
      if (navigator.share) await navigator.share({ title: 'TANA FUT', text, url: link });
      else {
        await navigator.clipboard.writeText(link);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {}
  };

  if (!state)
    return (
      <div className="card mx-auto mt-10 max-w-md space-y-3 p-6 text-center">
        <p className="h-display text-4xl">Sala {code}</p>
        <p className="text-mute">{hostGone ? 'Não encontramos o anfitrião desta sala. Confira o código ou peça um novo link.' : 'Procurando o anfitrião…'}</p>
        {kind === 'local' && <p className="text-xs text-gold">Modo local: só encontra salas abertas em outra aba deste navegador.</p>}
        <Link href="/multiplayer" className="btn-ghost">Voltar</Link>
      </div>
    );

  const game = gameBySlug(state.mode)!;
  const local = (ts: number) => ts + (host ? 0 : offset.current);
  const left = Math.max(0, Math.ceil((local(state.deadline) - now) / 1000));
  const players = Object.entries(state.players).sort((a, b) => b[1].score - a[1].score);
  const playing = players.filter(([, p]) => !p.spectator);
  const meP = state.players[me];
  const spectator = !!meP?.spectator;
  const onlineCount = players.filter(([, p]) => p.online).length;
  const lim = LIMITS[state.mode];

  return (
    <div className="space-y-4 pt-6">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <Link href="/multiplayer" className="text-sm font-semibold text-mute hover:text-neon">← Sair da sala</Link>
          <h1 className="h-display text-5xl leading-none" style={{ color: game.accent }}>{game.name}</h1>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="card h-display px-4 py-2 text-3xl tracking-[0.25em]" aria-label={`Código da sala ${code}`}>{code}</span>
          <button className="btn" onClick={share}>{copied ? 'Link copiado!' : 'Convidar'}</button>
        </div>
      </div>
      {kind === 'local' && <p className="rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-xs text-gold">Modo local: funciona entre abas deste navegador. Para jogar entre aparelhos, configure o Supabase (README).</p>}
      {hostGone && !host && <p className="rounded-xl border border-bad/50 bg-bad/10 px-3 py-2 text-sm text-bad">O anfitrião saiu ou perdeu a conexão. Aguarde ou crie uma nova sala.</p>}

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <div className="min-w-0">
          {state.phase === 'lobby' && (
            <section className="card space-y-4 p-5">
              <h2 className="h-display text-3xl">Sala de espera</h2>
              {host ? (
                <>
                  <p className="text-sm text-mute">Você é o anfitrião. Escolha o modo e comece quando todos entrarem.</p>
                  <div className="flex flex-wrap gap-2">
                    {MODE_LIST.map((m) => (
                      <button key={m} className={m === state.mode ? 'chip chip-on' : 'chip'} aria-pressed={m === state.mode} onClick={() => commit((s) => { s.mode = m; })}>{gameBySlug(m)!.name}</button>
                    ))}
                  </div>
                  <ul className="list-disc pl-5 text-sm text-[#cfe0d6]">{game.rules.map((r) => <li key={r}>{r}</li>)}</ul>
                  <button className="btn-neon min-h-12 w-full text-lg" disabled={onlineCount < lim.min} onClick={start}>
                    {onlineCount < lim.min ? `Aguardando jogadores (${onlineCount}/${lim.min})` : `Começar com ${Math.min(onlineCount, lim.max)} jogador(es)`}
                  </button>
                  {onlineCount > lim.max && <p className="text-xs text-gold">Este modo aceita até {lim.max}. Os demais assistem.</p>}
                </>
              ) : (
                <>
                  <p className="text-mute">Aguardando o anfitrião começar…</p>
                  <ul className="list-disc pl-5 text-sm text-[#cfe0d6]">{game.rules.map((r) => <li key={r}>{r}</li>)}</ul>
                </>
              )}
            </section>
          )}

          {(state.phase === 'question' || state.phase === 'reveal') && state.q && (
            <QuestionView state={state} me={me} left={left} spectator={spectator} onAnswer={(c) => send({ t: 'answer', id: me, choice: c })} db={db} />
          )}

          {state.phase === 'draft' && <DraftView state={state} me={me} left={left} db={db} onPick={(c) => send({ t: 'pick', id: me, choice: c })} />}

          {state.phase === 'end' && (
            <section className="card anim-pop space-y-4 p-6 text-center">
              <p className="text-mute">Fim de jogo</p>
              <p className="h-display text-6xl text-gold">{playing[0] ? `${playing[0][1].nick} venceu!` : 'Sem vencedor'}</p>
              {state.mode === 'mp-draft' && (
                <div className="grid gap-3 text-left sm:grid-cols-2">
                  {state.order.map((pid) => {
                    const sc = draftScore(db, state.picks[pid] || []);
                    return (
                      <div key={pid} className="rounded-xl bg-turf p-3">
                        <b>{state.players[pid]?.nick}</b> <span className="text-sm text-mute">força {sc.force} + entrosamento {sc.chem}</span>
                        <ul className="mt-1 text-sm">{(state.picks[pid] || []).map((id, i) => <li key={id}>{DRAFT_SLOTS[i]} · {db.byId.get(id)?.name}</li>)}</ul>
                      </div>
                    );
                  })}
                </div>
              )}
              {state.mode === 'mp-draft' && state.order.length >= 2 && (
                <DraftCup db={db} seed={`${code}:${state.round}`} order={state.order} picks={state.picks} nicks={Object.fromEntries(state.order.map((pid) => [pid, state.players[pid]?.nick ?? 'Técnico']))} />
              )}
              {host ? (
                <div className="flex flex-wrap justify-center gap-2">
                  <button className="btn-neon min-h-12 px-6" onClick={start}>Revanche</button>
                  <button className="btn-ghost" onClick={() => commit((s) => { s.phase = 'lobby'; })}>Trocar modo</button>
                </div>
              ) : <p className="text-sm text-mute">O anfitrião pode chamar a revanche.</p>}
              <p className="text-xs text-dim">Resultado salvo no seu histórico.</p>
            </section>
          )}
        </div>

        <aside className="card h-fit p-4" aria-label="Placar da sala">
          <h2 className="h-display mb-2 text-2xl">Placar ao vivo</h2>
          <ol className="space-y-1">
            {players.map(([pid, p], i) => (
              <li key={pid} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${pid === me ? 'bg-neon/15' : 'bg-turf'} ${p.online ? '' : 'opacity-50'}`}>
                <span className="w-5 text-mute">{p.spectator ? '👁' : i + 1}</span>
                <b className="flex-1 truncate">{p.nick}{pid === state.host ? ' ★' : ''}</b>
                {(state.phase === 'question') && !p.spectator && <span className={`text-xs ${state.answers[pid] ? 'text-neon' : 'text-dim'}`}>{state.answers[pid] ? 'respondeu' : '…'}</span>}
                <b className="text-gold">{p.score}</b>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-dim">★ anfitrião · 👁 assistindo · {onlineCount} online</p>
        </aside>
      </div>
      <p className="text-center text-xs text-dim">Outros modos: {GAMES.filter((g) => g.category !== 'Multiplayer').length} jogos solo em <Link className="underline" href="/jogos">/jogos</Link></p>
    </div>
  );
}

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

function currentDrafter(s: RoomState): string | undefined {
  return s.current;
}

function QuestionView({ state, me, left, spectator, onAnswer, db }: { state: RoomState; me: string; left: number; spectator: boolean; onAnswer: (c: string) => void; db: DB }) {
  const q = state.q!;
  const mine = state.answers[me]?.choice;
  const revealed = state.phase === 'reveal';
  const photo = q.photo ? db.byId.get(q.photo) : undefined;
  const total = Q_TIME[state.mode as 'mp-quiz'];
  return (
    <section className="card space-y-4 p-5">
      <div className="flex items-center justify-between text-sm text-mute">
        <span>Pergunta {state.qIndex + 1}/{state.total}</span>
        <span className={`h-display text-3xl ${left <= 3 && !revealed ? 'text-bad' : 'text-neon'}`}>{revealed ? '—' : left}</span>
      </div>
      {!revealed && <div className="h-1.5 overflow-hidden rounded-full bg-turf"><div className="h-full bg-neon transition-[width] duration-300" style={{ width: `${(left / total) * 100}%` }} /></div>}
      <div className="flex items-center gap-4">
        {photo && <PlayerPhoto p={photo} size={88} />}
        <h2 className="text-xl font-bold leading-snug">{q.q}</h2>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {q.options.map((o) => {
          const cls = revealed ? (o === q.answer ? 'opt opt-ok' : o === mine ? 'opt opt-bad' : 'opt opacity-60') : mine === o ? 'opt border-gold bg-gold/10' : 'opt';
          return (
            <button key={o} className={cls} disabled={!!mine || revealed || spectator} onClick={() => onAnswer(o)}>{o}</button>
          );
        })}
      </div>
      {revealed && (
        <p className="text-sm text-[#cfe0d6]">
          {state.mode === 'mp-duelo' && (state.winner ? <b className="text-gold">Ponto para {state.players[state.winner]?.nick}. </b> : <b className="text-mute">Ninguém respondeu. </b>)}
          {q.explain}
        </p>
      )}
      {spectator && <p className="text-xs text-gold">Você está assistindo esta partida.</p>}
      {state.mode === 'mp-duelo' && !revealed && <p className="text-xs text-mute">Duelo: o primeiro a responder decide a pergunta. Errou, o ponto vai para o rival.</p>}
    </section>
  );
}

function DraftView({ state, me, left, db, onPick }: { state: RoomState; me: string; left: number; db: DB; onPick: (c: string) => void }) {
  const cur = currentDrafter(state);
  const n = state.order.length;
  const round = Math.floor(state.turn / n);
  const slot = DRAFT_SLOTS[round];
  const myTurn = cur === me;
  return (
    <section className="card space-y-4 p-5">
      <div className="flex items-center justify-between">
        <p className="font-bold">
          Rodada {round + 1}/{DRAFT_SLOTS.length} · vaga <span className="text-neon">{slot === 'CUR' ? 'Curinga (qualquer posição)' : slot}</span>
        </p>
        <span className={`h-display text-3xl ${left <= 5 ? 'text-bad' : 'text-neon'}`}>{left}</span>
      </div>
      <p className={myTurn ? 'text-lg font-extrabold text-gold' : 'text-mute'}>{myTurn ? 'Sua vez de escolher!' : `Vez de ${state.players[cur || '']?.nick ?? '…'}`}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {state.options.map((id) => {
          const p = db.byId.get(id);
          if (!p) return null;
          return (
            <button key={id} disabled={!myTurn} onClick={() => onPick(id)} className="card flex flex-col items-center gap-1 p-2 text-center transition enabled:hover:border-neon disabled:opacity-70">
              <span className="h-display text-2xl text-gold">{tanaIndex(p)}</span>
              <PlayerPhoto p={p} size={64} />
              <b className="line-clamp-2 text-xs leading-tight">{p.name}</b>
              <span className="text-[10px] text-mute">{p.pos} · {p.nationality}</span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-dim">Se o tempo acabar, o sistema escolhe o jogador de maior Índice TANA. Entrosamento: mesma seleção ou clube em comum rende bônus.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {state.order.map((pid) => (
          <div key={pid} className={`rounded-lg px-3 py-2 text-sm ${pid === cur ? 'bg-gold/15' : 'bg-turf'}`}>
            <b>{state.players[pid]?.nick}</b>: {(state.picks[pid] || []).map((id) => db.byId.get(id)?.name.split(' ').slice(-1)[0]).join(', ') || '—'}
          </div>
        ))}
      </div>
    </section>
  );
}
