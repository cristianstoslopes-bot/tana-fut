'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { tanaIndex, useDB, type DB } from '@/lib/data';
import {
  BID_TIME,
  FORMAT_LABEL,
  MATCH_MS,
  POOLS,
  POSTURA_LABEL,
  blankState,
  botName,
  botTick,
  canBid,
  champTick,
  closeLot,
  maxBid,
  needs,
  newManager,
  openSlots,
  placeBid,
  playing,
  poolPlayers,
  sortedTable,
  squadSize,
  startAuction,
  teamPower,
  type Format,
  type Formacao,
  type LState,
  type Played,
  type PoolId,
  type Postura,
} from '@/lib/leilao';
import { connectRoom, isHost, lobbyChannel, validCode, type Msg, type Transport } from '@/lib/realtime';
import { displayName, saveMatch, useMounted, useProfile } from '@/lib/profile';
import type { Player } from '@/lib/types';
import PlayerPhoto from '../PlayerPhoto';
import { Loading } from '../kit';

function tabId() {
  try {
    let t = sessionStorage.getItem('tanafut_tab');
    if (!t) sessionStorage.setItem('tanafut_tab', (t = Math.random().toString(36).slice(2, 8)));
    return t;
  } catch {
    return 'x';
  }
}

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

function Inner({ code, db }: { code: string; db: DB }) {
  const sp = useSearchParams();
  const profile = useProfile();
  const [me] = useState(() => `${profile.id}:${tabId()}`);
  const myNick = displayName(profile);
  const [host] = useState(() => isHost(code));
  const [state, setState] = useState<LState | null>(() => {
    if (!host) return null;
      const s = blankState(me, myNick, `${code}:${Date.now()}`);
      const liga = sp.get('liga') as PoolId | null;
      if (liga && POOLS.some((p) => p.id === liga)) s.pool = liga;
      if (sp.get('bots')) {
        s.public = false;
        for (let i = 0; i < 3; i++) {
          const id = `bot${i + 1}`;
          s.managers[id] = newManager(botName(s), true);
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

  const commit = useCallback((fn: (s: LState) => void) => {
    const cur = ref.current;
    if (!cur) return;
    const next: LState = structuredClone(cur);
    fn(next);
    ref.current = next;
    setState(next);
    tr.current?.send({ t: 'state', s: next, hostNow: Date.now() });
  }, []);

  /* ---- ações (no anfitrião) ---- */
  const doBid = useCallback(
    (id: string, amount: number) => {
      const s = ref.current;
      if (!s) return 'Sala não carregada.';
      const why = canBid(db, s, id, amount);
      if (why) return why;
      commit((x) => {
        if (placeBid(db, x, id, amount, Date.now())) {
          x.feed.unshift(`${x.managers[id].nick} deu R$ ${amount} em ${db.byId.get(x.lot!.id)!.name}.`);
          x.feed = x.feed.slice(0, 30);
        }
      });
      return null;
    },
    [commit, db],
  );

  const doPostura = useCallback(
    (id: string, v: Postura) =>
      commit((x) => {
        if (x.managers[id]) x.managers[id].postura = v;
      }),
    [commit],
  );

  /* ---- conexão ---- */
  useEffect(() => {
    if (host) ref.current = state;
    lastHost.current = Date.now();
    const onMsg = (m: Msg) => {
      if (host) {
        const id = String(m.id ?? '');
        if (m.t === 'hello') {
          seen.current[id] = Date.now();
          const cur = ref.current!;
          const known = cur.managers[id];
          if (!known) {
            commit((x) => {
              if (x.phase === 'lobby' && playing(x).length < x.max) {
                x.managers[id] = newManager(String(m.nick).slice(0, 20), false);
                x.order.push(id);
                x.feed.unshift(`${String(m.nick).slice(0, 20)} entrou na sala.`);
              }
            });
          } else if (!known.online) commit((x) => void (x.managers[id].online = true));
          else tr.current?.send({ t: 'state', s: cur, hostNow: Date.now() });
        } else if (m.t === 'bid') {
          const why = doBid(id, Number(m.amount));
          if (why) tr.current?.send({ t: 'nope', to: id, why });
        } else if (m.t === 'postura') doPostura(id, m.v as Postura);
        else if (m.t === 'bye') commit((x) => void (x.managers[id] && (x.managers[id].online = false)));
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
      if (!s || !s.public || s.phase !== 'lobby') return;
      ch.announce({ code, host: s.managers[s.host].nick, pool: s.pool, desc: `${squadSize(s.formacao)} em campo, ${FORMAT_LABEL[s.format].toLowerCase()}`, n: playing(s).length, max: s.max });
    }, 3000);
    return () => {
      clearInterval(id);
      ch.close();
    };
  }, [host, code]);

  /* ---- relógio do anfitrião: lotes, bots, campeonato ---- */
  useEffect(() => {
    const rng = Math.random;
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
      for (const [pid, m] of Object.entries(s.managers)) {
        if (pid === me || m.bot || !m.online) continue;
        if (t - (seen.current[pid] || 0) > 10000) commit((x) => void (x.managers[pid].online = false));
      }
      if (t - lastPing.current > 4000) {
        lastPing.current = t;
        tr.current?.send({ t: 'state', s, hostNow: t });
      }
      if (s.phase === 'leilao' && s.lot) {
        if (t >= s.lot.deadline) commit((x) => closeLot(db, x, t));
        else {
          const before = s.lot.price + (s.lot.leader ?? '');
          const probe: LState = structuredClone(s);
          botTick(db, probe, t, rng);
          if (probe.lot && probe.lot.price + (probe.lot.leader ?? '') !== before) commit((x) => botTick(db, Object.assign(x, probe), t, () => 1));
        }
      } else if (s.phase === 'campeonato' && t >= (s.champ?.nextAt ?? 0)) {
        commit((x) => {
          // bots escolhem postura conforme a força do adversário
          for (const bid of playing(x)) if (x.managers[bid].bot) x.managers[bid].postura = (['def', 'eq', 'ofe'] as Postura[])[Math.floor(rng() * 3)];
          champTick(db, x, t);
        });
      }
    }, 250);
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

  if (!state)
    return (
      <div className="card mx-auto mt-10 max-w-md space-y-3 p-6 text-center">
        <p className="h-display text-3xl">Procurando a sala {code}…</p>
        <p className="text-sm text-mute">{kind === 'local' ? 'Modo local: a sala precisa estar aberta em outra aba deste navegador.' : 'Esperando o anfitrião responder.'}</p>
        <Link className="btn-ghost inline-flex" href="/leilao">
          Voltar
        </Link>
      </div>
    );

  const s = state;
  const t = now - (host ? 0 : offset);
  const send = (m: Msg) => {
    setErr('');
    if (host) {
      if (m.t === 'bid') setErr(doBid(me, Number(m.amount)) ?? '');
      else if (m.t === 'postura') doPostura(me, m.v as Postura);
    } else tr.current?.send({ ...m, id: me });
  };
  const link = typeof location !== 'undefined' ? `${location.origin}/leilao/sala/${code}` : '';

  return (
    <div className="space-y-5 py-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link className="text-sm text-mute hover:text-neon" href="/leilao">
          ← Leilão
        </Link>
        <h1 className="h-display text-4xl">
          Sala <span className="tracking-widest text-neon">{code}</span>
        </h1>
        <span className="chip">{POOLS.find((p) => p.id === s.pool)?.name}</span>
        <span className="chip">{squadSize(s.formacao)} em campo</span>
        <span className="chip">{FORMAT_LABEL[s.format]}</span>
        <button
          className="btn-ghost ml-auto"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {}
          }}
        >
          {copied ? 'Link copiado!' : 'Copiar link da sala'}
        </button>
      </div>
      {kind === 'local' && <p className="rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm">Modo local: só abas deste navegador entram nesta sala.</p>}
      {gone && <p className="rounded-xl border border-bad/40 bg-bad/10 p-3 text-sm">O anfitrião saiu ou a conexão caiu. Aguarde ou volte ao início.</p>}
      {err && (
        <p className="rounded-xl border border-bad/40 bg-bad/10 p-3 text-sm" role="alert">
          {err}
        </p>
      )}

      {s.phase === 'lobby' && <Lobby db={db} s={s} host={host} me={me} commit={commit} />}
      {s.phase === 'leilao' && <Auction db={db} s={s} me={me} t={t} send={send} />}
      {(s.phase === 'campeonato' || s.phase === 'fim') && <Championship db={db} s={s} me={me} t={t} send={send} host={host} commit={commit} />}
    </div>
  );
}

/* ---------------- Lobby ---------------- */
function Lobby({ db, s, host, me, commit }: { db: DB; s: LState; host: boolean; me: string; commit: (fn: (s: LState) => void) => void }) {
  const ids = playing(s);
  const pool = poolPlayers(db, s.pool);
  const enough = pool.length >= ids.length * squadSize(s.formacao);
  const opt = <T extends string>(label: string, val: T, cur: T, set: (v: T) => void) => (
    <button key={val} disabled={!host} onClick={() => set(val)} className={`rounded-xl border px-3 py-2 text-sm font-bold ${cur === val ? 'border-neon bg-neon/15 text-neon' : 'border-line text-mute hover:border-neon/60'}`}>
      {label}
    </button>
  );
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <section className="card space-y-5 p-5">
        <h2 className="h-display text-3xl">Regras da sala {host ? '' : '(o anfitrião escolhe)'}</h2>
        <div>
          <p className="mb-2 text-sm font-bold text-mute">Liga</p>
          <div className="flex flex-wrap gap-2">{POOLS.map((p) => opt(p.name, p.id, s.pool, (v) => commit((x) => void (x.pool = v))))}</div>
          <p className="mt-1 text-xs text-dim">{pool.length} jogadores neste banco.</p>
        </div>
        <div>
          <p className="mb-2 text-sm font-bold text-mute">Time</p>
          <div className="flex flex-wrap gap-2">
            {opt('5 em campo', '5' as Formacao, s.formacao, (v) => commit((x) => void (x.formacao = v)))}
            {opt('11 em campo', '11' as Formacao, s.formacao, (v) => commit((x) => void (x.formacao = v)))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-bold text-mute">Campeonato</p>
          <div className="flex flex-wrap gap-2">{(['pc', 'mm', 'ambos'] as Format[]).map((f) => opt(FORMAT_LABEL[f], f, s.format, (v) => commit((x) => void (x.format = v))))}</div>
        </div>
        {host && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-sm font-bold text-mute">
              Vagas na sala{' '}
              <select className="input ml-2" value={s.max} onChange={(e) => commit((x) => void (x.max = Math.max(ids.length, Number(e.target.value))))}>
                {Array.from({ length: 15 }, (_, i) => i + 2).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={s.public} onChange={(e) => commit((x) => void (x.public = e.target.checked))} /> Mostrar em “Salas abertas”
            </label>
          </div>
        )}
        {!enough && <p className="text-sm text-bad">Poucos jogadores neste banco para tantos técnicos. Troque a liga, use time de 5 ou tire técnicos.</p>}
        {host ? (
          <button className="btn-neon w-full text-lg" disabled={ids.length < 2 || !enough} onClick={() => commit((x) => (x.round++, startAuction(db, x, Date.now())))}>
            {ids.length < 2 ? 'Precisa de pelo menos 2 técnicos (adicione bots)' : 'Começar o leilão'}
          </button>
        ) : (
          <p className="text-center text-mute">Esperando o anfitrião começar…</p>
        )}
      </section>
      <section className="card space-y-3 p-5">
        <h2 className="h-display text-3xl">
          Técnicos {ids.length}/{s.max}
        </h2>
        <ul className="space-y-2">
          {ids.map((id) => (
            <li key={id} className="flex items-center gap-2 rounded-xl bg-panel2 px-3 py-2">
              <span className={`size-2 rounded-full ${s.managers[id].online ? 'bg-neon' : 'bg-dim'}`} />
              <b className="flex-1 truncate">
                {s.managers[id].nick}
                {id === me && ' (você)'}
              </b>
              {s.managers[id].bot && <span className="chip">bot</span>}
              {id === s.host && <span className="chip chip-on">anfitrião</span>}
              {host && id !== me && (
                <button
                  className="text-xs text-bad hover:underline"
                  onClick={() =>
                    commit((x) => {
                      delete x.managers[id];
                      x.order = x.order.filter((o) => o !== id);
                    })
                  }
                >
                  remover
                </button>
              )}
            </li>
          ))}
        </ul>
        {host && (
          <button
            className="btn-ghost w-full"
            disabled={ids.length >= s.max}
            onClick={() =>
              commit((x) => {
                const id = `bot${Date.now().toString(36)}`;
                x.managers[id] = newManager(botName(x), true);
                x.order.push(id);
              })
            }
          >
            + Adicionar bot
          </button>
        )}
      </section>
    </div>
  );
}

/* ---------------- Leilão ---------------- */
function Auction({ db, s, me, t, send }: { db: DB; s: LState; me: string; t: number; send: (m: Msg) => void }) {
  const lot = s.lot;
  const p = lot ? db.byId.get(lot.id) : undefined;
  const mine = s.managers[me];
  const left = lot ? Math.max(0, Math.ceil((lot.deadline - t) / 1000)) : 0;
  const next = lot ? (lot.leader ? lot.price + 1 : 1) : 1;
  const limit = mine ? maxBid(s, me) : 0;
  const need = mine ? needs(db, s, me) : null;
  const blocked = !mine || !p || openSlots(s, me) <= 0 || (s.strict && need![p.pos] <= 0);
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <section className="space-y-4">
        {p && lot ? (
          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center gap-5 bg-gradient-to-br from-turf to-panel p-5">
              <PlayerPhoto p={p} size={132} rounded="rounded-2xl" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase text-mute">
                  Lote {s.lotIdx + 1} · {p.pos} · {p.nationality}
                </p>
                <h2 className="h-display text-5xl leading-none">{p.name}</h2>
                <p className="text-sm text-mute">{p.club ?? p.clubs[p.clubs.length - 1]?.club}</p>
                <p className="mt-1 text-sm">
                  Índice TANA <b className="text-gold">{tanaIndex(p)}</b>
                </p>
              </div>
              <div className="text-center">
                <div className={`h-display text-7xl ${left <= 3 ? 'text-bad' : 'text-neon'}`} role="timer">
                  {left}
                </div>
                <div className="text-xs text-mute">segundos</div>
              </div>
            </div>
            <div className="h-2 bg-turf">
              <div className={`h-full transition-[width] duration-200 ${left <= 3 ? 'bg-bad' : 'bg-neon'}`} style={{ width: `${(Math.max(0, lot.deadline - t) / (BID_TIME * 1000)) * 100}%` }} />
            </div>
            <div className="flex flex-wrap items-center gap-4 p-5">
              <div>
                <p className="text-xs text-mute">Maior lance</p>
                <p className="h-display text-5xl text-gold">R$ {lot.price}</p>
                <p className="text-sm">{lot.leader ? <b>{s.managers[lot.leader]?.nick}{lot.leader === me && ' (você)'}</b> : <span className="text-mute">Sem lances ainda</span>}</p>
              </div>
              {mine && (
                <div className="ml-auto flex flex-wrap gap-2">
                  {[1, 5, 10].map((inc) => {
                    const amount = lot.leader ? lot.price + inc : inc;
                    return (
                      <button key={inc} className={inc === 1 ? 'btn-neon text-lg' : 'btn'} disabled={blocked || lot.leader === me || amount > limit} onClick={() => send({ t: 'bid', amount })}>
                        R$ {amount}
                      </button>
                    );
                  })}
                  <button className="btn-gold" disabled={blocked || lot.leader === me || limit < next} onClick={() => send({ t: 'bid', amount: limit })}>
                    Tudo: R$ {limit}
                  </button>
                </div>
              )}
            </div>
            {mine && blocked && <p className="px-5 pb-4 text-sm text-mute">{openSlots(s, me) <= 0 ? 'Seu elenco está completo. Agora é torcer.' : `Você não precisa de mais ${p.pos}.`}</p>}
          </div>
        ) : (
          <p className="card p-6 text-center text-mute">Preparando o próximo lote…</p>
        )}
        <div className="card max-h-56 space-y-1 overflow-y-auto p-4 text-sm">
          {s.feed.map((f, i) => (
            <p key={i} className={i === 0 ? 'text-ink' : 'text-mute'}>
              {f}
            </p>
          ))}
        </div>
      </section>
      <section className="space-y-3">
        {playing(s).map((id) => (
          <SquadCard key={id} db={db} s={s} id={id} me={me} />
        ))}
      </section>
    </div>
  );
}

function SquadCard({ db, s, id, me }: { db: DB; s: LState; id: string; me: string }) {
  const m = s.managers[id];
  const ps = m.squad.map((x) => db.byId.get(x)).filter(Boolean) as Player[];
  return (
    <div className={`card p-3 ${id === me ? 'border-neon' : ''}`}>
      <div className="mb-2 flex items-center gap-2">
        <b className="flex-1 truncate">
          {m.nick}
          {id === me && ' (você)'}
        </b>
        <span className="text-sm font-bold text-gold">R$ {m.budget}</span>
        <span className="text-xs text-mute">
          {ps.length}/{squadSize(s.formacao)}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {ps.map((p) => (
          <span key={p.id} className="flex items-center gap-1 rounded-full bg-panel2 py-0.5 pl-0.5 pr-2 text-xs" title={`${p.name} · R$ ${m.spent[p.id]}`}>
            <PlayerPhoto p={p} size={22} rounded="rounded-full" />
            {p.name.split(' ').slice(-1)[0]} <span className="text-gold">{m.spent[p.id]}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Campeonato ---------------- */
function LiveMatch({ s, m, elapsed }: { s: LState; m: Played; elapsed: number }) {
  const min = Math.min(90, Math.floor((elapsed / MATCH_MS) * 90));
  const ev = m.events.filter((e) => e.min <= min);
  const ga = ev.filter((e) => e.team === 'a').length,
    gb = ev.filter((e) => e.team === 'b').length;
  const over = min >= 90;
  return (
    <div className="card p-3">
      <div className="flex items-center gap-2">
        <b className={`flex-1 truncate text-right ${over && m.winner === m.a ? 'text-neon' : ''}`}>{s.managers[m.a]?.nick}</b>
        <span className="h-display rounded-lg bg-panel2 px-3 text-3xl tabular-nums">
          {ga} × {gb}
        </span>
        <b className={`flex-1 truncate ${over && m.winner === m.b ? 'text-neon' : ''}`}>{s.managers[m.b]?.nick}</b>
      </div>
      <p className="mt-1 text-center text-xs text-mute">
        {over ? 'Fim de jogo' : `${min}'`}
        {over && m.pens && ` · pênaltis ${m.pens[0]} × ${m.pens[1]}`}
      </p>
      {ev.length > 0 && (
        <p className="mt-1 text-center text-xs">
          {ev.map((e, i) => (
            <span key={i} className={e.team === 'a' ? 'text-neon' : 'text-gold'}>
              {i > 0 && ' · '}⚽ {e.min}&apos; {e.scorer}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

function Championship({ db, s, me, t, send, host, commit }: { db: DB; s: LState; me: string; t: number; send: (m: Msg) => void; host: boolean; commit: (fn: (s: LState) => void) => void }) {
  const c = s.champ!;
  const mine = s.managers[me];
  const wait = Math.max(0, Math.ceil((c.nextAt - t) / 1000));
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <section className="space-y-4">
        {s.phase === 'fim' && s.champion && (
          <div className="card anim-pop border-gold p-6 text-center">
            <p className="text-5xl">🏆</p>
            <h2 className="h-display text-5xl text-gold">{s.managers[s.champion].nick} é o campeão!</h2>
            {host && (
              <button
                className="btn-neon mt-4"
                onClick={() =>
                  commit((x) => {
                    x.phase = 'lobby';
                    x.champ = undefined;
                    x.champion = undefined;
                    for (const id of playing(x)) Object.assign(x.managers[id], { squad: [], spent: {}, budget: 100 });
                  })
                }
              >
                Jogar de novo
              </button>
            )}
          </div>
        )}
        {c.live ? (
          <div className="space-y-2">
            <h2 className="h-display text-3xl">
              {c.live.title} <span className="text-base text-bad">● ao vivo</span>
            </h2>
            {c.live.matches.map((m, i) => (
              <LiveMatch key={i} s={s} m={m} elapsed={t - c.live!.start} />
            ))}
          </div>
        ) : (
          s.phase !== 'fim' && (
            <div className="card p-5 text-center">
              <p className="h-display text-3xl">
                Próximo jogo em <span className="text-neon">{wait}s</span>
              </p>
              <p className="text-sm text-mute">{c.stage === 'liga' ? `Rodada ${c.ri + 1} de ${c.fixtures.length}` : 'Mata-mata'} · ajuste a postura do seu time agora.</p>
            </div>
          )
        )}
        {mine && s.phase !== 'fim' && (
          <div className="card flex flex-wrap items-center gap-2 p-4">
            <b className="mr-2">Sua postura:</b>
            {(['def', 'eq', 'ofe'] as Postura[]).map((v) => (
              <button key={v} className={`rounded-xl border px-3 py-2 text-sm font-bold ${mine.postura === v ? 'border-neon bg-neon/15 text-neon' : 'border-line text-mute'}`} onClick={() => send({ t: 'postura', v })}>
                {POSTURA_LABEL[v]}
              </button>
            ))}
            <span className="text-xs text-dim">Vale a partir do próximo jogo.</span>
          </div>
        )}
        {c.history.map((h, i) => (
          <details key={i} className="card p-4" open={i === 0 && !c.live}>
            <summary className="cursor-pointer font-bold">{h.title}</summary>
            <ul className="mt-2 space-y-1 text-sm">
              {h.matches.map((m, j) => (
                <li key={j}>
                  <b className={m.winner === m.a || (!m.winner && m.ga > m.gb) ? 'text-neon' : ''}>{s.managers[m.a]?.nick}</b> {m.ga} × {m.gb}{' '}
                  <b className={m.winner === m.b || (!m.winner && m.gb > m.ga) ? 'text-neon' : ''}>{s.managers[m.b]?.nick}</b>
                  {m.pens && <span className="text-mute"> (pên. {m.pens[0]}×{m.pens[1]})</span>}
                </li>
              ))}
            </ul>
          </details>
        ))}
      </section>
      <section className="space-y-3">
        {c.fixtures.length > 0 && (
          <div className="card overflow-x-auto p-3">
            <h3 className="h-display mb-2 text-2xl">Classificação</h3>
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
                {sortedTable(c, s).map(([id, r], i) => (
                  <tr key={id} className={id === me ? 'text-neon' : ''}>
                    <td>{i + 1}</td>
                    <td className="max-w-[9rem] truncate font-bold">{s.managers[id].nick}</td>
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
        )}
        {c.stage === 'mata' && (
          <div className="card p-3 text-sm">
            <h3 className="h-display mb-1 text-2xl">Vivos no mata-mata</h3>
            {c.alive.map((id) => s.managers[id]?.nick).join(' · ')}
          </div>
        )}
        {playing(s).map((id) => {
          const pw = teamPower(db, s, id);
          return (
            <div key={id} className="relative">
              <SquadCard db={db} s={s} id={id} me={me} />
              <span className="absolute right-3 top-9 text-[10px] text-mute">
                força {pw.ovr} · {POSTURA_LABEL[s.managers[id].postura]}
              </span>
            </div>
          );
        })}
      </section>
    </div>
  );
}
