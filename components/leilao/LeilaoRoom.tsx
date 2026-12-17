'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { tanaIndex, useDB, type DB } from '@/lib/data';
import {
  COUNTDOWN,
  ESTILO_LABEL,
  FORMATIONS,
  FORMAT_LABEL,
  IDLE_BOT_MS,
  LINEUP_TIME,
  LOT_TIME,
  POOLS,
  POSTURA_LABEL,
  SLOT_SHORT,
  actsAsBot,
  addBot,
  blankState,
  botName,
  botTick,
  canBid,
  champTick,
  cleanChat,
  closeLot,
  confirmPlace,
  crestChoices,
  filled,
  fit,
  maxBid,
  newManager,
  nextLot,
  passLot,
  placeBid,
  placeableSlots,
  playing,
  poolPlayers,
  rating,
  setFormation,
  setSize,
  slotTags,
  sortedTable,
  squadSize,
  startChamp,
  startCountdown,
  swap,
  type Estilo,
  type Format,
  type LState,
  type Live,
  type PoolId,
  type Postura,
} from '@/lib/leilao';
import { connectRoom, isHost, lobbyChannel, validCode, type Msg, type Transport } from '@/lib/realtime';
import { displayName, saveMatch, useMounted, useProfile } from '@/lib/profile';
import { flagSrc } from '@/lib/flags';
import PlayerPhoto from '../PlayerPhoto';
import { Crest } from '../ClubsLibrary';
import { Loading } from '../kit';
import ComoJogar from './ComoJogar';
import LiveMatch from './LiveMatch';

function tabId() {
  try {
    let t = sessionStorage.getItem('tanafut_tab');
    if (!t) sessionStorage.setItem('tanafut_tab', (t = Math.random().toString(36).slice(2, 8)));
    return t;
  } catch {
    return 'x';
  }
}

const OFFLINE_MS = 10_000;
const DROP_MS = 120_000;

export default function LeilaoRoom({ code }: { code: string }) {
  const { db, error } = useDB();
  const mounted = useMounted();
  if (!validCode(code))
    return (
      <p className="card mt-8 p-6">
        Código de sala inválido. <Link className="text-neon underline" href="/leilao">Voltar</Link>
      </p>
    );
  if (error) return <p className="card mt-8 p-6 text-bad">{error}</p>;
  if (!db || !mounted) return <Loading text="Entrando na sala…" />;
  return <Inner code={code} db={db} />;
}

type Act = Msg & { id: string };

/** Aplica no anfitrião a ação de um técnico. Devolve mensagem de erro ou null. */
function apply(db: DB, x: LState, a: Act, now: number): string | null {
  const id = a.id;
  const m = x.managers[id];
  const leader = id === x.leader;
  if (m && a.t !== 'chat') {
    m.lastAct = now;
    if (m.auto) m.auto = false; // voltou a jogar: retoma o time
  }
  switch (a.t) {
    case 'bid': {
      const why = canBid(db, x, id, Number(a.amount));
      if (why) return why;
      placeBid(db, x, id, Number(a.amount), now);
      return null;
    }
    case 'pass':
      if (x.lot) passLot(db, x, id, now);
      return null;
    case 'place':
      if (x.placing?.who !== id) return null;
      confirmPlace(db, x, id, Number(a.slot), now);
      return null;
    case 'swap':
      if (!m) return null;
      return swap(db, x, id, Number(a.i), Number(a.j)) ? null : 'Esse jogador não rende bem nessa vaga agora.';
    case 'formation':
      if (!m || !FORMATIONS[x.size][String(a.v)]) return null;
      if (x.phase === 'lobby') m.formation = String(a.v);
      else if (x.phase !== 'contagem') setFormation(db, x, id, String(a.v));
      return null;
    case 'ready':
      if (m && (x.phase === 'lobby' || x.phase === 'escalacao')) m.ready = !!a.v;
      return null;
    case 'crest': {
      if (!m || x.phase !== 'lobby') return null;
      const cid = String(a.v);
      if (Object.entries(x.managers).some(([o, mm]) => o !== id && mm.crest === cid)) return 'Esse escudo já é de outro técnico.';
      m.crest = cid;
      return null;
    }
    case 'postura':
      if (m && POSTURA_LABEL[a.v as Postura]) m.postura = a.v as Postura;
      return null;
    case 'estilo':
      if (m && ESTILO_LABEL[a.v as Estilo]) m.estilo = a.v as Estilo;
      return null;
    case 'chat': {
      if (!m) return null;
      if (x.muted.includes(id)) return 'O líder silenciou você no chat.';
      const text = cleanChat(String(a.text ?? ''));
      if (!text) return 'Mensagem bloqueada: sem links nem telefones, até 120 caracteres.';
      x.chat.push({ who: id, nick: m.nick, text, at: now });
      x.chat = x.chat.slice(-60);
      return null;
    }
  }
  if (!leader) return null;
  /* ---- comandos do líder ---- */
  const target = String(a.target ?? '');
  switch (a.t) {
    case 'cfg': {
      if (x.phase !== 'lobby') return null;
      const v = a.v;
      if (a.k === 'pool' && POOLS.some((p) => p.id === v)) {
        x.pool = v as PoolId;
        const choices = crestChoices(db, x.pool);
        playing(x).forEach((o, i) => (x.managers[o].crest = choices[i]));
      } else if (a.k === 'size' && (v === '5' || v === '11')) setSize(x, v);
      else if (a.k === 'format' && FORMAT_LABEL[v as Format]) x.format = v as Format;
      else if (a.k === 'returno' && ['auto', 'sim', 'nao'].includes(String(v))) x.returno = v as LState['returno'];
      else if (a.k === 'pens' && (v === 3 || v === 5)) x.pens = v;
      else if (a.k === 'max') x.max = Math.max(playing(x).length, Math.min(16, Number(v) || 8));
      else if (a.k === 'public' || a.k === 'locked' || a.k === 'hideOverall' || a.k === 'hideMoney') x[a.k] = !!v;
      return null;
    }
    case 'addBot':
      if (x.phase === 'lobby' && playing(x).length < x.max) addBot(db, x, now);
      return null;
    case 'kick':
      if (x.phase !== 'lobby' || target === x.leader || !x.managers[target]) return 'Só dá para remover alguém antes do jogo começar.';
      if (!x.managers[target].bot) x.kicked.push(target);
      x.feed.unshift(`${x.managers[target].nick} foi removido da sala.`);
      delete x.managers[target];
      x.order = x.order.filter((o) => o !== target);
      return null;
    case 'mute':
      x.muted = x.muted.includes(target) ? x.muted.filter((o) => o !== target) : [...x.muted, target];
      return null;
    case 'lead':
      if (x.managers[target] && !x.managers[target].bot) {
        x.leader = target;
        x.feed.unshift(`${x.managers[target].nick} agora é o líder da sala.`);
      }
      return null;
    case 'start': {
      if (x.phase !== 'lobby') return null;
      const ids = playing(x);
      if (ids.length < 2) return 'Precisa de pelo menos 2 técnicos.';
      if (ids.some((o) => !x.managers[o].ready && !actsAsBot(x.managers[o]))) return 'Todo mundo precisa marcar “Estou pronto”.';
      if (poolPlayers(db, x.pool).length < ids.length * squadSize(x.size)) return 'Poucos jogadores nesta liga para tantos técnicos.';
      startCountdown(db, x, now);
      return null;
    }
    case 'champ':
      if (x.phase === 'escalacao') startChamp(db, x, now);
      return null;
    case 'again':
      if (x.phase !== 'fim') return null;
      x.phase = 'lobby';
      x.champ = undefined;
      x.champion = undefined;
      x.lot = undefined;
      x.placing = undefined;
      for (const o of playing(x)) {
        const mm = x.managers[o];
        Object.assign(mm, { ready: mm.bot, auto: false, budget: 100, spent: {}, lastAct: now, lineup: Array(squadSize(x.size)).fill(null) });
      }
      return null;
  }
  return null;
}

function Inner({ code, db }: { code: string; db: DB }) {
  const sp = useSearchParams();
  const profile = useProfile();
  const [me] = useState(() => `${profile.id}:${tabId()}`);
  const myNick = displayName(profile);
  const [host] = useState(() => isHost(code));
  const [state, setState] = useState<LState | null>(() => {
    if (!host) return null;
    const t0 = Date.now();
    const s = blankState(me, myNick, `${code}:${t0}`, t0);
    const liga = sp.get('liga') as PoolId | null;
    if (liga && POOLS.some((p) => p.id === liga)) s.pool = liga;
    const choices = crestChoices(db, s.pool);
    s.managers[me].crest = choices[0];
    if (sp.get('bots')) {
      s.public = false;
      for (let i = 0; i < 3; i++) {
        const id = `bot${i + 1}`;
        s.managers[id] = newManager(botName(s), true, s.size, t0);
        s.managers[id].crest = choices[i + 1];
        s.order.push(id);
      }
    }
    return s;
  });
  const ref = useRef<LState | null>(null);
  const tr = useRef<Transport | null>(null);
  const [offset, setOffset] = useState(0);
  const seen = useRef<Record<string, number>>({});
  const lastHost = useRef(0);
  const lastPing = useRef(0);
  const [kind, setKind] = useState<'online' | 'local' | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const [gone, setGone] = useState(false);
  const saved = useRef('');
  const [hideMine, setHideMine] = useState(() => {
    try {
      return localStorage.getItem('tanafut_hide_stats') === '1';
    } catch {
      return false;
    }
  });

  /** Muda o estado no anfitrião e transmite. Se fn devolver false, nada muda. */
  const commit = useCallback((fn: (s: LState) => boolean | void) => {
    const cur = ref.current;
    if (!cur) return;
    const next: LState = structuredClone(cur);
    if (fn(next) === false) return;
    ref.current = next;
    setState(next);
    tr.current?.send({ t: 'state', s: next, hostNow: Date.now() });
  }, []);

  const hostAct = useCallback(
    (a: Act): string | null => {
      let why: string | null = null;
      commit((x) => {
        why = apply(db, x, a, Date.now());
        return why ? false : undefined;
      });
      return why;
    },
    [commit, db],
  );

  /* ---- conexão ---- */
  useEffect(() => {
    if (host) ref.current = state;
    lastHost.current = Date.now();
    const onMsg = (m: Msg) => {
      if (host) {
        const id = String(m.id ?? '');
        if (!id) return;
        if (m.t === 'hello') {
          seen.current[id] = Date.now();
          const cur = ref.current!;
          const known = cur.managers[id];
          if (cur.kicked.includes(id)) tr.current?.send({ t: 'nope', to: id, why: 'O líder removeu você desta sala.' });
          else if (!known) {
            if (cur.phase !== 'lobby' || cur.locked || playing(cur).length >= cur.max) {
              tr.current?.send({ t: 'state', s: cur, hostNow: Date.now() });
              return;
            }
            commit((x) => {
              const t0 = Date.now();
              const nick = String(m.nick).slice(0, 20) || 'Técnico';
              x.managers[id] = newManager(nick, false, x.size, t0);
              const used = new Set(Object.values(x.managers).map((o) => o.crest));
              x.managers[id].crest = crestChoices(db, x.pool).find((c) => !used.has(c));
              x.order.push(id);
              x.feed.unshift(`${nick} entrou na sala.`);
            });
          } else if (!known.online) commit((x) => void (x.managers[id].online = true));
          else tr.current?.send({ t: 'state', s: cur, hostNow: Date.now() });
        } else if (m.t === 'bye') commit((x) => (x.managers[id] ? void (x.managers[id].online = false) : false));
        else if (ref.current?.managers[id]) {
          const why = hostAct({ ...m, id });
          if (why) tr.current?.send({ t: 'nope', to: id, why });
        }
      } else if (m.t === 'state') {
        lastHost.current = Date.now();
        setOffset(Date.now() - Number(m.hostNow));
        ref.current = m.s as LState;
        setState(m.s as LState);
        setGone(false);
      } else if (m.t === 'nope' && m.to === me) setErr(String(m.why));
      else if (m.t === 'closed') setGone(true);
    };
    const t = connectRoom(code, onMsg, () => {
      if (!host) t.send({ t: 'hello', id: me, nick: myNick });
    });
    tr.current = t;
    setKind(t.kind);
    const bye = () => t.send(host ? { t: 'closed' } : { t: 'bye', id: me });
    window.addEventListener('beforeunload', bye);
    return () => {
      window.removeEventListener('beforeunload', bye);
      bye();
      t.close();
      tr.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, host, me]);

  /* ---- vitrine de salas públicas ---- */
  useEffect(() => {
    if (!host) return;
    const ch = lobbyChannel();
    if (!ch) return;
    const id = setInterval(() => {
      const s = ref.current;
      if (!s || !s.public || s.locked || s.phase !== 'lobby') return;
      ch.announce({ code, host: s.managers[s.leader]?.nick ?? '?', pool: s.pool, desc: `${squadSize(s.size)} em campo, ${FORMAT_LABEL[s.format].toLowerCase()}`, n: playing(s).length, max: s.max });
    }, 3000);
    return () => {
      clearInterval(id);
      ch.close();
    };
  }, [host, code]);

  /* ---- relógio do anfitrião ---- */
  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (!host) {
        if (t - lastPing.current > 3000) {
          lastPing.current = t;
          tr.current?.send({ t: 'hello', id: me, nick: myNick });
        }
        if (t - lastHost.current > 12000) setGone(true);
        return;
      }
      const s = ref.current;
      if (!s) return;
      // presença, inatividade e quedas
      for (const [pid, m] of Object.entries(s.managers)) {
        if (pid === me || m.bot) continue;
        const last = seen.current[pid] || 0;
        if (m.online && t - last > OFFLINE_MS) commit((x) => void (x.managers[pid].online = false));
        if (s.phase === 'lobby' && pid !== s.leader && t - m.lastAct > IDLE_BOT_MS)
          commit((x) => {
            x.feed.unshift(`${m.nick} ficou 3 minutos parado e saiu da sala.`);
            delete x.managers[pid];
            x.order = x.order.filter((o) => o !== pid);
          });
        else if (s.phase !== 'lobby' && s.phase !== 'fim' && !m.auto && (t - m.lastAct > IDLE_BOT_MS || (!m.online && t - last > DROP_MS)))
          commit((x) => {
            x.managers[pid].auto = true;
            x.managers[pid].ready = true;
            x.feed.unshift(`Um bot assumiu o time de ${m.nick}.`);
          });
      }
      if (t - lastPing.current > 4000) {
        lastPing.current = t;
        tr.current?.send({ t: 'state', s, hostNow: t });
      }
      if (s.phase === 'contagem') {
        if (t >= s.startAt) commit((x) => nextLot(db, x, t));
      } else if (s.phase === 'leilao') {
        if (s.placing) {
          const who = s.managers[s.placing.who];
          if (t >= s.placing.deadline || !who || actsAsBot(who)) commit((x) => confirmPlace(db, x, x.placing!.who, null, t));
        } else if (s.lot) {
          if (t >= s.lot.deadline) commit((x) => closeLot(db, x, t));
          else commit((x) => botTick(db, x, t, Math.random));
        } else commit((x) => nextLot(db, x, t));
      } else if (s.phase === 'escalacao') {
        if (t >= s.startAt || playing(s).every((o) => s.managers[o].ready)) commit((x) => startChamp(db, x, t));
      } else if (s.phase === 'campeonato') commit((x) => champTick(db, x, t));
    }, 200);
    return () => clearInterval(id);
  }, [host, me, myNick, commit, db]);

  /* ---- histórico pessoal ---- */
  useEffect(() => {
    if (!state || state.phase !== 'fim' || !state.managers[me]) return;
    const key = `${code}:${state.round}`;
    if (saved.current === key) return;
    saved.current = key;
    const c = state.champ;
    const pos = c ? sortedTable(c, state).findIndex(([id]) => id === me) : -1;
    const won = state.champion === me;
    saveMatch({ game: 'leilao', score: (won ? 300 : 0) + Math.max(0, 8 - pos) * 20, correct: won ? 1 : 0, total: 1, won, daily: false });
  }, [state, me, code]);

  const send = useCallback(
    (m: Msg) => {
      setErr('');
      if (host) setErr(hostAct({ ...m, id: me }) ?? '');
      else tr.current?.send({ ...m, id: me });
    },
    [host, hostAct, me],
  );

  if (!state)
    return (
      <div className="card mx-auto mt-10 max-w-md space-y-3 p-6 text-center">
        <p className="h-display text-3xl">Procurando a sala {code}…</p>
        <p className="text-sm text-mute">{kind === 'local' ? 'Modo local: a sala precisa estar aberta em outra aba deste navegador.' : 'Esperando o anfitrião responder.'}</p>
        {err && <p className="text-sm text-bad">{err}</p>}
        <Link className="btn-ghost inline-flex" href="/leilao">
          Voltar
        </Link>
      </div>
    );

  // a opção "esconder notas" de cada um vale só na tela dele
  const s = hideMine && !state.hideOverall ? { ...state, hideOverall: true } : state;
  const t = now - (host ? 0 : offset);
  const link = typeof location !== 'undefined' ? `${location.origin}/leilao/sala/${code}` : '';
  const inRoom = !!s.managers[me];

  return (
    <div className="space-y-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link className="text-sm text-mute hover:text-neon" href="/leilao">
          ← Leilão
        </Link>
        <h1 className="h-display text-3xl md:text-4xl">
          Sala <span className="tracking-widest text-neon">{code}</span>
        </h1>
        <span className="chip">{POOLS.find((p) => p.id === s.pool)?.name}</span>
        <span className="chip">{squadSize(s.size)} em campo</span>
        <span className="chip hidden sm:inline-flex">{FORMAT_LABEL[s.format]}</span>
        <PhaseSteps phase={s.phase} />
        <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-xs font-bold text-mute" title="Só na sua tela">
          <input
            type="checkbox"
            checked={hideMine || state.hideOverall}
            disabled={state.hideOverall}
            onChange={(e) => {
              setHideMine(e.target.checked);
              try {
                localStorage.setItem('tanafut_hide_stats', e.target.checked ? '1' : '0');
              } catch {}
            }}
          />
          Esconder notas
        </label>
        <button
          className="btn-ghost text-sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {}
          }}
        >
          {copied ? 'Link copiado!' : 'Copiar convite'}
        </button>
      </div>
      {kind === 'local' && <p className="rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm">Modo local: só abas deste navegador entram nesta sala.</p>}
      {gone && <p className="rounded-xl border border-bad/40 bg-bad/10 p-3 text-sm">O anfitrião saiu ou a conexão caiu. Aguarde ou volte ao início.</p>}
      {!inRoom && <p className="rounded-xl border border-line bg-panel2 p-3 text-sm">{s.kicked.includes(me) ? 'Você foi removido desta sala.' : s.phase === 'lobby' ? (s.locked ? 'A sala está trancada.' : 'A sala está cheia.') : 'O jogo já começou: você está assistindo.'}</p>}
      {err && (
        <p className="rounded-xl border border-bad/40 bg-bad/10 p-3 text-sm" role="alert">
          {err}
        </p>
      )}

      {s.phase === 'lobby' && <Lobby db={db} s={s} me={me} send={send} />}
      {(s.phase === 'contagem' || s.phase === 'leilao') && <Auction db={db} s={s} me={me} t={t} send={send} />}
      {s.phase === 'escalacao' && <Lineup db={db} s={s} me={me} t={t} send={send} />}
      {(s.phase === 'campeonato' || s.phase === 'fim') && <Championship db={db} s={s} me={me} t={t} send={send} />}
      {s.phase !== 'lobby' && <ChatBox s={s} me={me} send={send} />}
    </div>
  );
}

const PHASES: [LState['phase'][], string][] = [
  [['lobby'], 'Saguão'],
  [['contagem', 'leilao'], 'Leilão'],
  [['escalacao'], 'Escalação'],
  [['campeonato', 'fim'], 'Campeonato'],
];
function PhaseSteps({ phase }: { phase: LState['phase'] }) {
  const cur = PHASES.findIndex(([ps]) => ps.includes(phase));
  return (
    <ol className="flex items-center gap-1 text-[11px] font-bold uppercase" aria-label="Fases do jogo">
      {PHASES.map(([, label], i) => (
        <li key={label} className={`rounded px-1.5 py-0.5 ${i === cur ? 'bg-neon text-black' : i < cur ? 'text-neon' : 'text-dim'}`}>
          {i + 1}. {label}
        </li>
      ))}
    </ol>
  );
}

function ManagerCrest({ db, cid, size = 28 }: { db: DB; cid?: string; size?: number }) {
  const c = cid ? db.clubById.get(cid) : undefined;
  if (c) return <Crest c={c} size={size} />;
  return (
    <span className="grid shrink-0 place-items-center rounded-lg bg-white text-xs text-[#334]" style={{ width: size, height: size }} aria-hidden>
      ?
    </span>
  );
}

/* ---------------- Saguão ---------------- */
function Lobby({ db, s, me, send }: { db: DB; s: LState; me: string; send: (m: Msg) => void }) {
  const ids = playing(s);
  const pool = poolPlayers(db, s.pool);
  const amLeader = s.leader === me;
  const mine = s.managers[me];
  const enough = pool.length >= ids.length * squadSize(s.size);
  const allReady = ids.every((o) => s.managers[o].ready || actsAsBot(s.managers[o]));
  const cfg = (k: string, v: unknown) => send({ t: 'cfg', k, v });
  const opt = (label: string, active: boolean, on: () => void, key?: string) => (
    <button key={key ?? label} disabled={!amLeader} onClick={on} className={`pill ${active ? 'pill-on' : ''}`} aria-pressed={active}>
      {label}
    </button>
  );
  const takenCrest = new Set(
    Object.entries(s.managers)
      .filter(([o]) => o !== me)
      .map(([, m]) => m.crest),
  );
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        {mine && (
          <section className="card space-y-3 p-4">
            <h2 className="h-display text-2xl">Seu clube</h2>
            <div>
              <p className="mb-1 text-xs font-bold uppercase text-mute">Escudo (um por técnico)</p>
              <div className="flex flex-wrap gap-1.5">
                {crestChoices(db, s.pool).map((cid) => {
                  const c = db.clubById.get(cid)!;
                  const on = mine.crest === cid;
                  return (
                    <button key={cid} disabled={takenCrest.has(cid)} onClick={() => send({ t: 'crest', v: cid })} title={c.name} aria-label={`Escudo do ${c.name}`} aria-pressed={on} className={`rounded-lg p-0.5 ${on ? 'ring-2 ring-neon' : ''} disabled:opacity-25`}>
                      <Crest c={c} size={34} />
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <p className="mb-1 text-xs font-bold uppercase text-mute">Formação inicial</p>
              <div className="flex flex-wrap gap-1.5">
                {Object.keys(FORMATIONS[s.size]).map((f) => (
                  <button key={f} onClick={() => send({ t: 'formation', v: f })} className={`pill ${mine.formation === f ? 'pill-on' : ''}`} aria-pressed={mine.formation === f}>
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <button className={mine.ready ? 'btn-gold w-full' : 'btn-neon w-full text-lg'} onClick={() => send({ t: 'ready', v: !mine.ready })}>
              {mine.ready ? '✓ Pronto! (toque para desmarcar)' : 'Estou pronto'}
            </button>
          </section>
        )}
        <section className="card space-y-4 p-4">
          <h2 className="h-display text-2xl">Regras da sala {!amLeader && <span className="text-sm text-mute">(quem escolhe é o líder 👑)</span>}</h2>
          <div>
            <p className="mb-1 text-xs font-bold uppercase text-mute">Liga dos jogadores</p>
            <div className="flex flex-wrap gap-1.5">{POOLS.map((p) => opt(p.name, s.pool === p.id, () => cfg('pool', p.id), p.id))}</div>
            <p className="mt-1 text-xs text-dim">{pool.length} jogadores neste banco.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-1 text-xs font-bold uppercase text-mute">Tamanho do time</p>
              <div className="flex flex-wrap gap-1.5">
                {opt('5 (1 GOL + 4)', s.size === '5', () => cfg('size', '5'))}
                {opt('11 jogadores', s.size === '11', () => cfg('size', '11'))}
              </div>
            </div>
            <div>
              <p className="mb-1 text-xs font-bold uppercase text-mute">Pênaltis no mata-mata</p>
              <div className="flex flex-wrap gap-1.5">
                {opt('3 cobranças', s.pens === 3, () => cfg('pens', 3))}
                {opt('5 cobranças', s.pens === 5, () => cfg('pens', 5))}
              </div>
            </div>
          </div>
          <div>
            <p className="mb-1 text-xs font-bold uppercase text-mute">Campeonato</p>
            <div className="flex flex-wrap gap-1.5">{(['pc', 'mm', 'ambos'] as Format[]).map((f) => opt(FORMAT_LABEL[f], s.format === f, () => cfg('format', f), f))}</div>
            {s.format !== 'mm' && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {opt('Returno: automático', s.returno === 'auto', () => cfg('returno', 'auto'))}
                {opt('Turno e returno', s.returno === 'sim', () => cfg('returno', 'sim'))}
                {opt('Só turno', s.returno === 'nao', () => cfg('returno', 'nao'))}
              </div>
            )}
            <p className="mt-1 text-xs text-dim">Automático: turno e returno com até 4 técnicos. No formato misto com 10 ou mais técnicos, a fase de liga vira 2 grupos.</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <label className="font-bold text-mute">
              Vagas{' '}
              <select disabled={!amLeader} className="input ml-1 w-auto py-1" value={s.max} onChange={(e) => cfg('max', Number(e.target.value))}>
                {Array.from({ length: 15 }, (_, i) => i + 2).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            {(
              [
                ['public', 'Sala pública (aparece em Salas abertas)'],
                ['locked', 'Trancar a sala'],
                ['hideOverall', 'Esconder a nota dos jogadores'],
                ['hideMoney', 'Esconder o dinheiro dos rivais'],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="flex items-center gap-2">
                <input type="checkbox" disabled={!amLeader} checked={s[k]} onChange={(e) => cfg(k, e.target.checked)} /> {label}
              </label>
            ))}
          </div>
          {!enough && <p className="text-sm text-bad">Poucos jogadores nesta liga para tantos técnicos: troque a liga, use time de 5 ou tire técnicos.</p>}
          {amLeader ? (
            <button className="btn-neon w-full text-lg" disabled={ids.length < 2 || !enough || !allReady} onClick={() => send({ t: 'start' })}>
              {ids.length < 2 ? 'Precisa de pelo menos 2 técnicos (adicione bots)' : !allReady ? 'Esperando todos marcarem “Estou pronto”' : 'Começar o leilão'}
            </button>
          ) : (
            <p className="text-center text-mute">Esperando o líder começar…</p>
          )}
        </section>
        <ComoJogar />
      </div>
      <div className="space-y-4">
        <section className="card space-y-2 p-4">
          <h2 className="h-display text-2xl">
            Técnicos {ids.length}/{s.max} {s.locked && '🔒'}
          </h2>
          <ul className="space-y-1.5">
            {ids.map((id) => {
              const m = s.managers[id];
              return (
                <li key={id} className="flex items-center gap-2 rounded-lg bg-panel2 px-2 py-1.5">
                  <ManagerCrest db={db} cid={m.crest} />
                  <span className={`size-2 shrink-0 rounded-full ${m.online ? 'bg-neon' : 'bg-dim'}`} title={m.online ? 'conectado' : 'desconectado'} />
                  <b className="min-w-0 flex-1 truncate text-sm">
                    {id === s.leader && '👑 '}
                    {m.nick}
                    {id === me && ' (você)'}
                  </b>
                  {m.bot ? <span className="chip">bot</span> : m.ready ? <span className="chip chip-on">pronto</span> : <span className="chip">esperando</span>}
                  {amLeader && id !== me && (
                    <span className="flex gap-1.5 text-xs">
                      {!m.bot && (
                        <button className="text-mute hover:text-gold" title="Passar a liderança" aria-label={`Passar a liderança para ${m.nick}`} onClick={() => send({ t: 'lead', target: id })}>
                          👑
                        </button>
                      )}
                      {!m.bot && (
                        <button className="text-mute hover:text-gold" title={s.muted.includes(id) ? 'Liberar chat' : 'Silenciar no chat'} aria-label={s.muted.includes(id) ? `Liberar chat de ${m.nick}` : `Silenciar ${m.nick}`} onClick={() => send({ t: 'mute', target: id })}>
                          {s.muted.includes(id) ? '🔇' : '💬'}
                        </button>
                      )}
                      <button className="text-bad hover:underline" onClick={() => send({ t: 'kick', target: id })}>
                        remover
                      </button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {amLeader && (
            <button className="btn-ghost w-full" disabled={ids.length >= s.max} onClick={() => send({ t: 'addBot' })}>
              + Adicionar bot
            </button>
          )}
          <p className="text-xs text-dim">Parado 3 minutos no saguão, o técnico sai da sala (menos o líder).</p>
        </section>
        <ChatBox s={s} me={me} send={send} />
      </div>
    </div>
  );
}

/* ---------------- Campo com a formação ---------------- */
function Pitch({ db, s, id, highlight, selected, onSlot, small }: { db: DB; s: LState; id: string; highlight?: number[]; selected?: number | null; onSlot?: (i: number) => void; small?: boolean }) {
  const m = s.managers[id];
  const rows = FORMATIONS[s.size][m.formation] ?? Object.values(FORMATIONS[s.size])[0];
  const starts: number[] = [];
  rows.reduce((acc, r) => (starts.push(acc), acc + r.length), 0);
  const size = small ? 30 : s.size === '5' ? 58 : 42;
  return (
    <div className="relative overflow-hidden rounded-xl border-2 border-white/70 bg-[repeating-linear-gradient(0deg,#1f7a3a_0_28px,#238342_28px_56px)] p-2">
      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-white/50" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 size-16 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/50" />
      <div className="relative flex flex-col-reverse gap-1.5">
        {rows.map((row, ri) => (
          <div key={ri} className="flex justify-around gap-0.5">
            {row.map((slot, ci) => {
              const i = starts[ri] + ci;
              const pid = m.lineup[i];
              const p = pid ? db.byId.get(pid) : undefined;
              const f = p ? fit(p, slot) : 1;
              const hi = highlight?.includes(i);
              const sel = selected === i;
              const cls = `flex min-w-0 flex-col items-center rounded-lg p-0.5 ${hi ? 'animate-pulse bg-gold/60 ring-2 ring-gold' : ''} ${sel ? 'bg-neon/50 ring-2 ring-neon' : ''}`;
              const label = p ? `${SLOT_SHORT[slot]}: ${p.name}` : `Vaga ${SLOT_SHORT[slot]} vazia`;
              const body = (
                <>
                  {p ? (
                    <span className="relative">
                      <PlayerPhoto p={p} size={size} rounded="rounded-md" className={`ring-1 ${f < 0.9 ? 'ring-2 ring-bad' : 'ring-black/30'}`} />
                      {f < 1 && (
                        <span
                          className={`absolute -right-1.5 -top-1.5 grid place-items-center rounded-full font-black leading-none shadow ${f < 0.9 ? 'bg-bad text-white' : 'bg-gold text-black'}`}
                          style={{ width: small ? 14 : 18, height: small ? 14 : 18, fontSize: small ? 10 : 13 }}
                          title={`Fora da posição: rende ${Math.round(f * 100)}%`}
                        >
                          ?
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="grid place-items-center rounded-md border-2 border-dashed border-white/60 text-[10px] font-bold text-white/90" style={{ width: size, height: size }}>
                      {SLOT_SHORT[slot]}
                    </span>
                  )}
                  {!small && <span className="mt-0.5 w-full truncate rounded bg-black/55 px-0.5 text-center text-[10px] leading-tight text-white">{p ? p.name.split(' ').slice(-1)[0] : '—'}</span>}
                  {p && (
                    <span className={`rounded px-1 text-[9px] font-extrabold leading-tight ${f >= 1 ? 'bg-white text-black' : f >= 0.9 ? 'bg-gold text-black' : 'bg-bad text-white'}`}>
                      {SLOT_SHORT[slot]}
                      {f < 1 && ` ${Math.round(f * 100)}%`}
                    </span>
                  )}
                </>
              );
              return onSlot ? (
                <button key={i} type="button" onClick={() => onSlot(i)} className={cls} style={{ width: size + 16 }} aria-label={label}>
                  {body}
                </button>
              ) : (
                <div key={i} className={cls} style={{ width: size + 16 }} title={label}>
                  {body}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Cartão do jogador: fundo branco, escudo e nota ---------------- */
function PlayerCard({ db, s, pid }: { db: DB; s: LState; pid: string }) {
  const p = db.byId.get(pid)!;
  const club = p.clubId ? db.clubById.get(p.clubId) : undefined;
  const flag = flagSrc(p.nationality);
  return (
    <div className="relative w-[132px] shrink-0 overflow-hidden rounded-xl bg-white text-[#111] shadow-lg ring-2 ring-gold sm:w-[176px]">
      <div className="aspect-square w-full overflow-hidden bg-white">
        <PlayerPhoto p={p} size={176} rounded="rounded-none" className="!h-full !w-full" />
      </div>
      {club && (
        <span className="absolute left-1.5 top-1.5">
          <Crest c={club} size={30} />
        </span>
      )}
      {!s.hideOverall && (
        <span className="absolute right-1.5 top-1.5 rounded-md bg-[#111] px-1.5 py-0.5 text-center text-white">
          <span className="block text-[9px] font-bold leading-none">NOTA</span>
          <span className="h-display block text-2xl leading-none text-gold">{tanaIndex(p)}</span>
        </span>
      )}
      <div className="border-t-2 border-gold bg-white px-2 py-1">
        <p className="truncate text-xs font-extrabold uppercase sm:text-sm">{p.name}</p>
        <p className="flex items-center gap-1 truncate text-[11px] text-[#555]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {flag && <img src={flag} alt="" width={16} height={12} className="inline-block" />}
          {p.club ?? club?.name ?? p.nationality}
        </p>
      </div>
    </div>
  );
}

/* ---------------- Leilão ---------------- */
function Auction({ db, s, me, t, send }: { db: DB; s: LState; me: string; t: number; send: (m: Msg) => void }) {
  const lot = s.lot;
  const p = lot ? db.byId.get(lot.id) : undefined;
  const mine = s.managers[me];
  const placing = s.placing;
  const myPlace = placing?.who === me ? placing : undefined;
  const [sel, setSel] = useState<number | null>(null);
  const [other, setOther] = useState('');
  const left = lot ? Math.max(0, (lot.deadline - t) / 1000) : 0;
  const limit = mine ? maxBid(s, me) : 0;
  const reason = mine && lot && p && !placing ? canBid(db, s, me, lot.price + 1) : null;
  const disabled = !mine || !lot || !!placing || lot.leader === me || lot.passed.includes(me) || (reason !== null && reason !== 'Você já lidera.' && !reason.startsWith('Seu limite'));
  const price = lot?.price ?? 0;

  // atalhos: 1 2 3 = +1 +5 +10, T = tudo, P = passar
  useEffect(() => {
    if (disabled) return;
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === '1') send({ t: 'bid', amount: price + 1 });
      else if (k === '2') send({ t: 'bid', amount: price + 5 });
      else if (k === '3') send({ t: 'bid', amount: price + 10 });
      else if (k === 't') send({ t: 'bid', amount: limit });
      else if (k === 'p') send({ t: 'pass' });
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [disabled, price, limit, send]);

  const countdown = s.phase === 'contagem' ? Math.max(0, Math.ceil((s.startAt - t) / 1000)) : 0;
  const placingPlayer = placing ? db.byId.get(placing.player) : undefined;
  const placeOpts = myPlace && placingPlayer ? placeableSlots(s, me, placingPlayer) : [];
  const onSlot = (i: number) => {
    if (myPlace) return send({ t: 'place', slot: i });
    if (sel === null) return setSel(mine?.lineup[i] ? i : null);
    if (sel !== i) send({ t: 'swap', i: sel, j: i });
    setSel(null);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <section className="space-y-3">
        {s.phase === 'contagem' && (
          <div className="card p-6 text-center">
            <p className="text-sm font-bold uppercase text-mute">O leilão começa em</p>
            <p className="h-display anim-pop text-8xl text-neon" role="timer" key={countdown}>
              {countdown}
            </p>
            <p className="text-sm text-mute">{s.lots.length} jogadores sorteados · R$ 100 para cada técnico · guarde R$ 1 por vaga vazia</p>
            <div className="mx-auto mt-2 h-2 max-w-sm overflow-hidden rounded bg-panel2">
              <div className="h-full bg-neon transition-[width] duration-200" style={{ width: `${(1 - Math.max(0, s.startAt - t) / COUNTDOWN) * 100}%` }} />
            </div>
          </div>
        )}
        {placing && placingPlayer && (
          <div className={`card p-4 text-center ${myPlace ? 'border-gold' : ''}`}>
            {myPlace ? (
              <>
                <p className="h-display anim-pop text-6xl text-gold">É SEU!</p>
                <p className="text-sm">
                  <b>{placingPlayer.name}</b> por R$ {mine?.spent[placingPlayer.id]}. Toque numa vaga <span className="rounded bg-gold px-1 font-bold text-black">dourada</span> do seu campo para escalar.
                </p>
                <p className="text-xs text-mute">O leilão continua depois que você escalar ({Math.max(0, Math.ceil((myPlace.deadline - t) / 1000))} s; se o tempo acabar, ele vai para a melhor vaga).</p>
              </>
            ) : (
              <p className="text-sm text-mute">
                <b className="text-ink">{s.managers[placing.who]?.nick}</b> arrematou <b className="text-ink">{placingPlayer.name}</b> e está escalando… ({Math.max(0, Math.ceil((placing.deadline - t) / 1000))} s)
              </p>
            )}
          </div>
        )}
        {s.phase === 'leilao' && lot && p && !placing && (
          <div className="card overflow-hidden">
            <div className="flex gap-3 p-3 sm:gap-5 sm:p-4">
              <PlayerCard db={db} s={s} pid={p.id} />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-xs font-bold uppercase text-mute">
                  Jogador {s.lotIdx + 1} de {s.lots.length}
                </p>
                <h2 className="h-display text-2xl leading-none sm:text-4xl">{p.name}</h2>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-xs text-mute">Posições:</span>
                  {slotTags(p, s.size).map((x) => (
                    <span key={x} className="rounded bg-neon px-1.5 text-xs font-extrabold text-black">
                      {x}
                    </span>
                  ))}
                </div>
                <div className="flex items-end gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-mute">Lance atual</p>
                    <p className="h-display text-4xl text-gold sm:text-5xl">R$ {lot.price}</p>
                    <p className="truncate text-sm">
                      {lot.leader ? (
                        <b>
                          {s.managers[lot.leader]?.nick}
                          {lot.leader === me && ' (você)'}
                        </b>
                      ) : (
                        <span className="text-mute">Sem lances</span>
                      )}
                    </p>
                  </div>
                  <div className="ml-auto text-center">
                    <div className={`h-display text-5xl tabular-nums sm:text-6xl ${left <= 3 ? 'text-bad' : 'text-neon'}`} role="timer" aria-label={`${Math.ceil(left)} segundos`}>
                      {Math.ceil(left)}
                    </div>
                    <div className="text-[10px] text-mute">segundos</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="h-2 bg-panel2">
              <div className={`h-full transition-[width] duration-200 ${left <= 3 ? 'bg-bad' : 'bg-neon'}`} style={{ width: `${Math.min(1, (left * 1000) / LOT_TIME) * 100}%` }} />
            </div>
            {mine && (
              <div className="space-y-2 p-3">
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {(
                    [
                      [1, '1'],
                      [5, '2'],
                      [10, '3'],
                    ] as const
                  ).map(([inc, key]) => (
                    <button key={inc} className="btn-neon flex-col !px-1 !py-2" disabled={disabled || price + inc > limit} onClick={() => send({ t: 'bid', amount: price + inc })}>
                      <span className="text-lg leading-none">+{inc}</span>
                      <span className="text-[10px] font-normal opacity-80">
                        R$ {price + inc}
                        <span className="hidden sm:inline"> · tecla {key}</span>
                      </span>
                    </button>
                  ))}
                  <button className="btn-gold flex-col !px-1 !py-2" disabled={disabled || limit <= price} onClick={() => send({ t: 'bid', amount: limit })}>
                    <span className="text-lg leading-none">Tudo</span>
                    <span className="text-[10px] font-normal opacity-80">
                      R$ {limit}
                      <span className="hidden sm:inline"> · T</span>
                    </span>
                  </button>
                  <form
                    className="flex"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (other) send({ t: 'bid', amount: Number(other) });
                      setOther('');
                    }}
                  >
                    <input className="input w-full min-w-0 !rounded-r-none !px-2 text-sm" inputMode="numeric" placeholder="Outro" value={other} disabled={disabled} onChange={(e) => setOther(e.target.value.replace(/\D/g, '').slice(0, 3))} aria-label="Outro valor" />
                    <button className="btn !rounded-l-none !px-2" disabled={disabled || !other}>
                      OK
                    </button>
                  </form>
                  <button className="btn-ghost flex-col !px-1 !py-2" disabled={lot.passed.includes(me) || lot.leader === me} onClick={() => send({ t: 'pass' })}>
                    <span className="leading-none">Passar</span>
                    <span className="hidden text-[10px] font-normal opacity-80 sm:inline">tecla P</span>
                  </button>
                </div>
                <p className="text-xs text-mute">
                  {lot.passed.includes(me)
                    ? 'Você passou: não pode mais dar lance neste jogador.'
                    : lot.leader === me
                      ? 'Você lidera! Se ninguém cobrir, ele é seu.'
                      : reason && !reason.startsWith('Seu limite')
                        ? reason
                        : `Seu limite agora: R$ ${limit}. Cada lance garante pelo menos 3 s no relógio.`}
                </p>
              </div>
            )}
          </div>
        )}
        {mine && (
          <div className="card space-y-2 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <ManagerCrest db={db} cid={mine.crest} size={26} />
              <b>Seu time</b>
              <span className="text-sm font-bold text-gold">R$ {mine.budget}</span>
              <span className="text-xs text-mute">
                {filled(mine)}/{squadSize(s.size)} · {mine.formation}
              </span>
              {!s.hideOverall && <span className="ml-auto text-xs text-mute">média {rating(db, s, me)}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] font-bold uppercase text-mute">Formação:</span>
              {Object.keys(FORMATIONS[s.size]).map((f) => (
                <button key={f} className={`pill !px-2 !py-0.5 text-xs ${mine.formation === f ? 'pill-on' : ''}`} disabled={s.phase === 'contagem'} onClick={() => send({ t: 'formation', v: f })} aria-pressed={mine.formation === f}>
                  {f}
                </button>
              ))}
            </div>
            <Pitch db={db} s={s} id={me} highlight={placeOpts} selected={sel} onSlot={onSlot} />
            <p className="text-xs text-dim">
              <span className="mr-1 inline-grid size-4 place-items-center rounded-full bg-gold text-[10px] font-black text-black">?</span>fora da posição (90%)
              <span className="mx-1 ml-2 inline-grid size-4 place-items-center rounded-full bg-bad text-[10px] font-black text-white">?</span>posição errada (50%)
            </p>
            <p className="text-xs text-dim">{myPlace ? 'Escolha a vaga do jogador.' : 'Toque em dois jogadores para trocar de vaga (durante o leilão, só onde eles rendem bem).'}</p>
          </div>
        )}
        <div className="card max-h-40 space-y-0.5 overflow-y-auto p-3 text-sm" aria-live="polite">
          {s.feed.slice(0, 20).map((f, i) => (
            <p key={i} className={i === 0 ? 'text-ink' : 'text-mute'}>
              {f}
            </p>
          ))}
        </div>
      </section>
      <section className="space-y-2">
        <h3 className="h-display text-2xl">Técnicos</h3>
        {playing(s)
          .filter((id) => id !== me)
          .map((id) => (
            <RivalCard key={id} db={db} s={s} id={id} me={me} />
          ))}
      </section>
    </div>
  );
}

function RivalCard({ db, s, id, me }: { db: DB; s: LState; id: string; me: string }) {
  const m = s.managers[id];
  const lead = s.lot?.leader === id;
  return (
    <details className={`card p-2 ${lead ? 'border-gold' : ''}`}>
      <summary className="flex cursor-pointer list-none items-center gap-2">
        <ManagerCrest db={db} cid={m.crest} size={26} />
        <b className="min-w-0 flex-1 truncate text-sm">
          {id === s.leader && '👑 '}
          {m.nick}
          {id === me && ' (você)'}
          {m.auto && <span className="ml-1 text-xs text-mute">(bot assumiu)</span>}
          {!m.bot && !m.online && <span className="ml-1 text-xs text-bad">(caiu)</span>}
        </b>
        {lead && <span className="chip chip-on">lidera</span>}
        {s.lot?.passed.includes(id) && <span className="chip">passou</span>}
        <span className="text-sm font-bold text-gold">{s.hideMoney ? 'R$ ?' : `R$ ${m.budget}`}</span>
        <span className="text-xs text-mute">
          {filled(m)}/{squadSize(s.size)}
        </span>
      </summary>
      <div className="mt-2">
        <Pitch db={db} s={s} id={id} small />
      </div>
    </details>
  );
}

/* ---------------- Tática ---------------- */
function Tactics({ s, me, send, live }: { s: LState; me: string; send: (m: Msg) => void; live?: boolean }) {
  const m = s.managers[me];
  if (!m) return null;
  return (
    <div className="card space-y-2 p-3">
      <div>
        <p className="mb-1 text-xs font-bold uppercase text-mute">Formação</p>
        <div className="flex flex-wrap gap-1">
          {Object.keys(FORMATIONS[s.size]).map((f) => (
            <button key={f} className={`pill !px-2 !py-1 text-xs ${m.formation === f ? 'pill-on' : ''}`} onClick={() => send({ t: 'formation', v: f })} aria-pressed={m.formation === f}>
              {f}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs font-bold uppercase text-mute">Postura {live && <span className="text-bad">● vale na hora</span>}</p>
        <div className="flex flex-wrap gap-1">
          {(Object.keys(POSTURA_LABEL) as Postura[]).map((v) => (
            <button key={v} className={`pill !px-2 !py-1 text-xs ${m.postura === v ? 'pill-on' : ''}`} onClick={() => send({ t: 'postura', v })} aria-pressed={m.postura === v}>
              {POSTURA_LABEL[v]}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs font-bold uppercase text-mute">Estilo de jogo</p>
        <div className="flex flex-wrap gap-1">
          {(Object.keys(ESTILO_LABEL) as Estilo[]).map((v) => (
            <button key={v} className={`pill !px-2 !py-1 text-xs ${m.estilo === v ? 'pill-on' : ''}`} onClick={() => send({ t: 'estilo', v })} aria-pressed={m.estilo === v}>
              {ESTILO_LABEL[v]}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-dim">O estilo que combina com o elenco rende mais: bola longa pede time alto, pelas pontas pede pontas e laterais, toque de bola pede meio-campo cheio.</p>
      </div>
    </div>
  );
}

/* ---------------- Escalação ---------------- */
function Lineup({ db, s, me, t, send }: { db: DB; s: LState; me: string; t: number; send: (m: Msg) => void }) {
  const mine = s.managers[me];
  const [sel, setSel] = useState<number | null>(null);
  const left = Math.max(0, Math.ceil((s.startAt - t) / 1000));
  const onSlot = (i: number) => {
    if (sel === null) return setSel(i);
    if (sel !== i) send({ t: 'swap', i: sel, j: i });
    setSel(null);
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <section className="space-y-3">
        <div className="card flex flex-wrap items-center gap-3 p-3">
          <div className="min-w-0 flex-1">
            <h2 className="h-display text-3xl">Escalação</h2>
            <p className="text-sm text-mute">Arrume o time e escolha formação, postura e estilo. As vagas que sobraram foram preenchidas de graça.</p>
          </div>
          <div className="text-center">
            <div className={`h-display text-5xl ${left <= 10 ? 'text-bad' : 'text-neon'}`}>{left}</div>
            <div className="text-[10px] text-mute">segundos</div>
          </div>
          <div className="h-2 w-full overflow-hidden rounded bg-panel2">
            <div className="h-full bg-neon" style={{ width: `${(Math.max(0, s.startAt - t) / LINEUP_TIME) * 100}%` }} />
          </div>
        </div>
        {mine ? (
          <>
            <div className="card space-y-2 p-3">
              <div className="flex items-center gap-2">
                <ManagerCrest db={db} cid={mine.crest} size={26} />
                <b>Seu time</b>
                {!s.hideOverall && <span className="ml-auto text-sm text-mute">média {rating(db, s, me)}</span>}
              </div>
              <Pitch db={db} s={s} id={me} selected={sel} onSlot={onSlot} />
              <p className="text-xs text-dim">Toque em dois jogadores para trocar. Fora da posição: vaga vizinha rende 90%, longe rende 50%. Goleiro só no gol.</p>
            </div>
            <button className={mine.ready ? 'btn-gold w-full' : 'btn-neon w-full text-lg'} onClick={() => send({ t: 'ready', v: !mine.ready })}>
              {mine.ready ? '✓ Pronto para os jogos' : 'Estou pronto'}
            </button>
          </>
        ) : (
          <p className="card p-4 text-mute">Os técnicos estão escalando os times.</p>
        )}
        {s.leader === me && (
          <button className="btn-ghost w-full" onClick={() => send({ t: 'champ' })}>
            Começar o campeonato agora (líder)
          </button>
        )}
      </section>
      <section className="space-y-2">
        <Tactics s={s} me={me} send={send} />
        {playing(s).map((id) => (
          <div key={id} className="card flex items-center gap-2 p-2 text-sm">
            <ManagerCrest db={db} cid={s.managers[id].crest} size={24} />
            <b className="flex-1 truncate">{s.managers[id].nick}</b>
            {!s.hideOverall && <span className="text-mute">média {rating(db, s, id)}</span>}
            {s.managers[id].ready ? <span className="chip chip-on">pronto</span> : <span className="chip">escalando</span>}
          </div>
        ))}
      </section>
    </div>
  );
}

/* ---------------- Campeonato ---------------- */
function MatchRow({ db, s, m, minute, me, over }: { db: DB; s: LState; m: Live; minute: number; me: string; over: boolean }) {
  const mine = m.a === me || m.b === me;
  return (
    <div className={`card p-2.5 ${mine ? 'border-neon' : ''}`}>
      <div className="flex items-center gap-2">
        <b className={`min-w-0 flex-1 truncate text-right text-sm ${over && m.winner === m.a ? 'text-neon' : ''}`}>{s.managers[m.a]?.nick}</b>
        <ManagerCrest db={db} cid={s.managers[m.a]?.crest} size={24} />
        <span className="h-display rounded bg-panel2 px-2 text-3xl tabular-nums">
          {m.ga} × {m.gb}
        </span>
        <ManagerCrest db={db} cid={s.managers[m.b]?.crest} size={24} />
        <b className={`min-w-0 flex-1 truncate text-sm ${over && m.winner === m.b ? 'text-neon' : ''}`}>{s.managers[m.b]?.nick}</b>
      </div>
      <p className="mt-0.5 text-center text-xs text-mute">
        {over ? 'Fim de jogo' : `${minute}'`}
        {m.pens && ` · pênaltis ${m.pens[0]} × ${m.pens[1]}`}
      </p>
      {m.events.length > 0 && (
        <p className="mt-0.5 text-center text-[11px]">
          {m.events.map((e, i) => (
            <span key={i} className={e.team === 'a' ? 'text-neon' : 'text-gold'}>
              {i > 0 && ' · '}⚽ {e.min}&apos; {e.scorer}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

function Table({ db, s, me, group }: { db: DB; s: LState; me: string; group?: number }) {
  const c = s.champ!;
  return (
    <div className="card overflow-x-auto p-2">
      <h3 className="h-display mb-1 text-xl">{group === undefined ? 'Classificação' : `Grupo ${'AB'[group]}`}</h3>
      <table className="w-full text-sm">
        <thead className="text-xs text-mute">
          <tr>
            <th className="text-left">#</th>
            <th className="text-left">Técnico</th>
            <th>J</th>
            <th>V</th>
            <th>E</th>
            <th>D</th>
            <th>SG</th>
            <th>P</th>
          </tr>
        </thead>
        <tbody>
          {sortedTable(c, s, group).map(([id, r], i) => (
            <tr key={id} className={id === me ? 'text-neon' : ''}>
              <td>{i + 1}</td>
              <td className="max-w-[9rem]">
                <span className="flex items-center gap-1 truncate font-bold">
                  <ManagerCrest db={db} cid={s.managers[id]?.crest} size={18} />
                  {s.managers[id]?.nick}
                </span>
              </td>
              <td className="text-center">{r.j}</td>
              <td className="text-center">{r.v}</td>
              <td className="text-center">{r.e}</td>
              <td className="text-center">{r.d}</td>
              <td className="text-center">{r.gp - r.gc}</td>
              <td className="text-center font-bold">{r.pts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Championship({ db, s, me, t, send }: { db: DB; s: LState; me: string; t: number; send: (m: Msg) => void }) {
  const c = s.champ!;
  const mine = s.managers[me];
  const wait = Math.max(0, Math.ceil((c.nextAt - t) / 1000));
  // qual jogo da rodada assistir no campo (padrão: o seu)
  const [watch, setWatch] = useState<number | null>(null);
  const myIdx = c.live ? c.live.matches.findIndex((m) => m.a === me || m.b === me) : -1;
  const wi = c.live ? Math.min(c.live.matches.length - 1, watch ?? (myIdx >= 0 ? myIdx : 0)) : 0;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <section className="space-y-3">
        {s.phase === 'fim' && (
          <div className="card anim-pop border-gold p-6 text-center">
            <p className="text-5xl">🏆</p>
            {s.champion && (
              <>
                <div className="my-2 flex justify-center">
                  <ManagerCrest db={db} cid={s.managers[s.champion]?.crest} size={64} />
                </div>
                <h2 className="h-display text-4xl text-gold sm:text-5xl">{s.managers[s.champion]?.nick} é o campeão!</h2>
              </>
            )}
            {s.leader === me && (
              <button className="btn-neon mt-4" onClick={() => send({ t: 'again' })}>
                Jogar de novo
              </button>
            )}
          </div>
        )}
        {c.live ? (
          <div className="space-y-2">
            <h2 className="h-display text-2xl">
              {c.live.title} <span className="text-base text-bad">● ao vivo {c.minute}&apos;</span>
            </h2>
            <div className="h-1.5 overflow-hidden rounded bg-panel2">
              <div className="h-full bg-bad" style={{ width: `${(c.minute / 90) * 100}%` }} />
            </div>
            {c.live.matches[wi] && (
              <LiveMatch key={`${c.live.startedAt}-${wi}`} db={db} s={s} m={c.live.matches[wi]} index={wi} minute={c.minute} startedAt={c.live.startedAt} hostNow={t} />
            )}
            {c.live.matches.length > 1 && <p className="text-xs text-mute">Toque num jogo para assistir no campo. O campo mostra os lances com um minuto de atraso.</p>}
            {c.live.matches.map((m, i) => (
              <div
                key={i}
                role="button"
                tabIndex={0}
                className={`block w-full cursor-pointer text-left ${i === wi ? 'rounded-xl ring-2 ring-gold' : ''}`}
                onClick={() => setWatch(i)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setWatch(i))}
                aria-pressed={i === wi}
                aria-label={`Assistir ${s.managers[m.a]?.nick} contra ${s.managers[m.b]?.nick}`}
              >
                <MatchRow db={db} s={s} m={m} minute={c.minute} me={me} over={false} />
              </div>
            ))}
          </div>
        ) : (
          s.phase !== 'fim' && (
            <div className="card p-4 text-center">
              <p className="h-display text-3xl">
                Próximo jogo em <span className="text-neon">{wait}s</span>
              </p>
              <p className="text-sm text-mute">{c.stage === 'liga' ? `Rodada ${c.ri + 1} de ${c.fixtures.length}` : 'Mata-mata: empate vai para os pênaltis'} · ajuste a tática agora.</p>
            </div>
          )
        )}
        {mine && s.phase !== 'fim' && <Tactics s={s} me={me} send={send} live={!!c.live} />}
        {c.history.map((h, i) => (
          <details key={i} className="card p-3" open={i === 0 && !c.live}>
            <summary className="cursor-pointer font-bold">{h.title}</summary>
            <div className="mt-2 space-y-1.5">
              {h.matches.map((m, j) => (
                <MatchRow key={j} db={db} s={s} m={m} minute={90} me={me} over />
              ))}
            </div>
          </details>
        ))}
      </section>
      <section className="space-y-2">
        {c.fixtures.length > 0 && (c.groups.length === 2 ? c.groups.map((_, g) => <Table key={g} db={db} s={s} me={me} group={g} />) : <Table db={db} s={s} me={me} />)}
        {c.stage === 'mata' && (
          <div className="card p-3 text-sm">
            <h3 className="h-display mb-1 text-xl">Vivos no mata-mata</h3>
            {c.alive.map((id) => s.managers[id]?.nick).join(' · ')}
          </div>
        )}
        {mine && (
          <div className="card space-y-2 p-3">
            <b className="text-sm">Seu time</b>
            <Pitch db={db} s={s} id={me} small />
          </div>
        )}
        {playing(s)
          .filter((id) => id !== me)
          .map((id) => (
            <RivalCard key={id} db={db} s={s} id={id} me={me} />
          ))}
      </section>
    </div>
  );
}

/* ---------------- Chat ---------------- */
function ChatBox({ s, me, send }: { s: LState; me: string; send: (m: Msg) => void }) {
  const [text, setText] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const n = s.chat.length;
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [n]);
  const muted = s.muted.includes(me);
  return (
    <section className="card space-y-2 p-3">
      <h3 className="h-display text-xl">Chat da sala</h3>
      <div ref={box} className="h-32 space-y-0.5 overflow-y-auto rounded bg-panel2 p-2 text-sm">
        {s.chat.length === 0 && <p className="text-dim">Ninguém falou nada ainda.</p>}
        {s.chat.map((c, i) => (
          <p key={i} className="break-words">
            <b className={c.who === me ? 'text-neon' : 'text-gold'}>{c.nick}:</b> {c.text}
          </p>
        ))}
      </div>
      {s.managers[me] && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            send({ t: 'chat', text });
            setText('');
          }}
        >
          <input className="input min-w-0 flex-1 py-1.5 text-sm" maxLength={120} value={text} onChange={(e) => setText(e.target.value)} placeholder={muted ? 'O líder silenciou você' : 'Mensagem (sem links)'} disabled={muted} aria-label="Mensagem do chat" />
          <button className="btn !px-3 text-sm" disabled={muted}>
            Enviar
          </button>
        </form>
      )}
    </section>
  );
}
