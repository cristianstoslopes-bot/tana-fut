'use client';

import { useEffect, useState } from 'react';
import type { GameProps } from './types';
import type { DB } from '@/lib/data';
import type { Rng } from '@/lib/rng';
import type { Player } from '@/lib/types';
import {
  CAT_LABEL,
  DIF_LABEL,
  LIGAS,
  ROUBO_LABEL,
  aiMove,
  aiSuspensions,
  applyMove,
  builderOffers,
  byKey,
  cellBlock,
  giveUp,
  makeVelhaGrid,
  newVState,
  passTurn,
  type Dificuldade,
  type Roubo,
  type VState,
  type VelhaCat,
  type VelhaLiga,
  type VelhaOpts,
} from '@/lib/velha';
import Grade from './Grade';
import VelhaBoard, { VelhaTop } from './velha/Board';
import VelhaAnswer from './velha/Answer';
import { BUILD_ORDER, GridBuilder, HandOff, SuspPick, gridFrom } from './velha/Setup';
import VelhaOnline from './velha/Online';

export type VelhaMode = 'box' | 'ia' | 'local' | 'online';
export interface VelhaSettings {
  mode: VelhaMode;
  dif: Dificuldade;
  roubo: Roubo;
  builder: boolean;
  susp: boolean;
  mc: boolean;
  cats: VelhaCat[];
  names: [string, string];
}

const MODES: { id: VelhaMode; label: string; desc: string; icon: string }[] = [
  { id: 'box', label: 'Box2Box', desc: 'Sozinho, contra o relógio', icon: '⏱️' },
  { id: 'ia', label: 'Contra o computador', desc: 'Você é o X', icon: '🤖' },
  { id: 'local', label: 'Passe e jogue', desc: '2 pessoas no mesmo aparelho', icon: '📱' },
  { id: 'online', label: 'Online', desc: 'Sala com um amigo pelo link', icon: '🌐' },
];
const ALL_CATS: VelhaCat[] = ['equipes', 'paises', 'premios', 'ligas', 'colegas', 'coringa'];

/** Jogo da Velha (estilo Tiki-Taka-Toe). No Desafio do Dia, é o Box2Box com a grade do dia. */
export default function JogoDaVelha(props: GameProps) {
  const { db, rng, daily, onFinish } = props;
  const [cfg, setCfg] = useState<VelhaSettings>({ mode: 'ia', dif: 'normal', roubo: 'nao', builder: false, susp: false, mc: false, cats: ALL_CATS, names: ['Jogador 1', 'Jogador 2'] });
  const [run, setRun] = useState<{ opts: VelhaOpts; n: number; join?: string } | null>(null);

  // link de convite: /jogos/grade?sala=CODIGO abre direto a sala online
  useEffect(() => {
    if (daily) return;
    const code = new URLSearchParams(location.search).get('sala');
    if (!code || !/^[A-HJ-NP-Z2-9]{5}$/.test(code.toUpperCase())) return;
    const id = setTimeout(() => {
      setCfg((c) => ({ ...c, mode: 'online' }));
      setRun({ opts: { dif: 'normal', liga: 'todas', cats: ALL_CATS }, n: 1, join: code.toUpperCase() });
    }, 0);
    return () => clearTimeout(id);
  }, [daily]);

  // ao começar (ou voltar às opções), sobe para o topo: no celular o botão Jogar fica lá embaixo
  const runKey = run?.n ?? 0;
  useEffect(() => {
    if (!daily) window.scrollTo({ top: 0 });
  }, [runKey, daily]);

  if (daily) return <Grade {...props} />;

  if (run) {
    if (cfg.mode === 'box') return <BoxRun key={run.n} db={db} rng={rng} cfg={cfg} opts={run.opts} onFinish={onFinish} />;
    if (cfg.mode === 'online') return <VelhaOnline db={db} rng={rng} cfg={cfg} opts={run.opts} join={run.join} onFinish={onFinish} onBack={() => setRun(null)} />;
    return <TwoPlayer key={run.n} db={db} rng={rng} cfg={cfg} opts={run.opts} onFinish={onFinish} onBack={() => setRun(null)} />;
  }
  return <SetupScreen cfg={cfg} setCfg={setCfg} onPlay={(liga) => setRun({ opts: { dif: cfg.dif, liga, cats: cfg.cats }, n: Date.now() })} />;
}

/* ---------------- Tela de opções (como o Pass & Play do Tiki-Taka-Toe) ---------------- */
function Seg<T extends string>({ value, options, labels, onChange, disabled }: { value: T; options: T[]; labels: Record<T, string>; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className={`grid overflow-hidden rounded-xl border border-line ${disabled ? 'opacity-40' : ''}`} style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o) => (
        <button key={o} type="button" disabled={disabled} onClick={() => onChange(o)} aria-pressed={value === o} className={`px-2 py-2.5 text-sm font-bold ${value === o ? 'bg-[#3b2bd1] text-white' : 'bg-panel hover:bg-panel2'}`}>
          {labels[o]}
        </button>
      ))}
    </div>
  );
}

function Toggle({ on, onChange, icon, title, desc, disabled }: { on: boolean; onChange: (v: boolean) => void; icon: string; title: string; desc: string; disabled?: boolean }) {
  return (
    <label className={`flex cursor-pointer items-center gap-3 ${disabled ? 'cursor-not-allowed opacity-40' : ''}`}>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-panel2 text-xl">{icon}</span>
      <span className="min-w-0 flex-1">
        <b className="block">{title}</b>
        <span className="text-xs text-mute">{desc}</span>
      </span>
      <input type="checkbox" className="peer sr-only" checked={on && !disabled} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="relative h-7 w-12 shrink-0 rounded-full bg-line transition peer-checked:bg-[#3b2bd1] peer-focus-visible:ring-2 peer-focus-visible:ring-gold after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5" />
    </label>
  );
}

function SetupScreen({ cfg, setCfg, onPlay }: { cfg: VelhaSettings; setCfg: (f: (c: VelhaSettings) => VelhaSettings) => void; onPlay: (l: VelhaLiga) => void }) {
  const set = <K extends keyof VelhaSettings>(k: K, v: VelhaSettings[K]) => setCfg((c) => ({ ...c, [k]: v }));
  const twoP = cfg.mode !== 'box';
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <section className="card space-y-4 p-4 sm:p-5">
        <h2 className="h-display text-2xl">Modo de jogo</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MODES.map((m) => (
            <button key={m.id} type="button" onClick={() => set('mode', m.id)} aria-pressed={cfg.mode === m.id} className={`rounded-xl border p-3 text-left ${cfg.mode === m.id ? 'border-neon bg-neon/15' : 'border-line bg-panel hover:border-neon'}`}>
              <span className="text-2xl">{m.icon}</span>
              <b className="block leading-tight">{m.label}</b>
              <span className="text-xs text-mute">{m.desc}</span>
            </button>
          ))}
        </div>
        {cfg.mode === 'local' && (
          <div className="grid gap-2 sm:grid-cols-2">
            {[0, 1].map((k) => (
              <label key={k} className="text-sm">
                {k ? 'O' : 'X'}
                <input
                  className="input mt-1 w-full"
                  maxLength={16}
                  value={cfg.names[k]}
                  onChange={(e) => {
                    const n = [...cfg.names] as [string, string];
                    n[k] = e.target.value;
                    set('names', n);
                  }}
                />
              </label>
            ))}
          </div>
        )}
      </section>

      <section className="card space-y-3 p-4 sm:p-5">
        <h2 className="h-display text-2xl">Configurações</h2>
        <Seg value={cfg.dif} options={['facil', 'normal', 'dificil']} labels={DIF_LABEL} onChange={(v) => set('dif', v)} />
        <Seg value={cfg.roubo} options={['nao', 'tres', 'livre']} labels={ROUBO_LABEL} onChange={(v) => set('roubo', v)} disabled={!twoP} />
        <Toggle on={cfg.builder} onChange={(v) => set('builder', v)} icon="🧩" title="Construtor de grade" desc="Escolham a grade alternadamente." disabled={!twoP} />
        <Toggle on={cfg.susp} onChange={(v) => set('susp', v)} icon="🟥" title="Suspensões" desc="Cada um escolhe 3 jogadores que o rival não pode usar." disabled={!twoP} />
        <Toggle on={cfg.mc} onChange={(v) => set('mc', v)} icon="🔢" title="Múltipla escolha" desc="Responda escolhendo entre 4 opções." />
        <div>
          <b className="block">Categorias</b>
          <span className="text-xs text-mute">Escolha quais categorias aparecem na grade.</span>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ALL_CATS.map((c) => (
              <label key={c} className={`flex items-center gap-2 text-sm ${c === 'equipes' ? 'opacity-60' : 'cursor-pointer'}`}>
                <input
                  type="checkbox"
                  className="size-5 accent-[#3b2bd1]"
                  checked={cfg.cats.includes(c)}
                  disabled={c === 'equipes'}
                  onChange={(e) => set('cats', e.target.checked ? [...cfg.cats, c] : cfg.cats.filter((x) => x !== c))}
                />
                {CAT_LABEL[c]}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-dim">Clubes sempre aparecem. Técnicos e títulos de clube ainda não estão no banco de dados.</p>
        </div>
        {!twoP && <p className="text-xs text-dim">Roubos, construtor e suspensões valem nos modos de 2 jogadores.</p>}
      </section>

      <section className="space-y-2">
        <h2 className="h-display text-2xl">Escolha a liga</h2>
        {LIGAS.map((l) => (
          <div key={l.id} className="card flex items-center gap-3 p-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-panel2 text-2xl" aria-hidden>
              {l.icon}
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-lg leading-tight">{l.label}</b>
              <span className="text-sm text-mute">
                {MODES.find((m) => m.id === cfg.mode)?.label} · {l.desc}
              </span>
            </span>
            <button className="rounded-xl bg-[#3b2bd1] px-5 py-3 font-extrabold text-white hover:bg-[#4a3be0]" onClick={() => onPlay(l.id)}>
              Jogar
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}

/* ---------------- Box2Box ---------------- */
function BoxRun({ db, rng, cfg, opts, onFinish }: { db: DB; rng: Rng; cfg: VelhaSettings; opts: VelhaOpts; onFinish: GameProps['onFinish'] }) {
  const [grid] = useState(() => makeVelhaGrid(db, opts, rng));
  return <Grade db={db} rng={rng} daily={false} onFinish={onFinish} grid={grid} mc={cfg.mc} opts={opts} />;
}

/* ---------------- Dois jogadores: no mesmo aparelho ou contra o computador ---------------- */
type Stage = { k: 'build'; picks: string[] } | { k: 'hand'; to: 0 | 1; next: Stage } | { k: 'susp'; who: 0 | 1 } | { k: 'play' };

function TwoPlayer({ db, rng, cfg, opts, onFinish, onBack }: { db: DB; rng: Rng; cfg: VelhaSettings; opts: VelhaOpts; onFinish: GameProps['onFinish']; onBack: () => void }) {
  const ai = cfg.mode === 'ia';
  const names: [string, string] = ai ? ['Você', 'Computador'] : [cfg.names[0].trim() || 'Jogador 1', cfg.names[1].trim() || 'Jogador 2'];
  const [series, setSeries] = useState<[number, number]>([0, 0]);
  const [first, setFirst] = useState<0 | 1>(0);
  const [sel, setSel] = useState<number | null>(null);
  const [susp, setSusp] = useState<[string[], string[]]>([[], []]);
  const [flash, setFlash] = useState('');
  const [builtPicks, setBuiltPicks] = useState<string[] | undefined>(undefined);

  /** Monta o estado da partida. sp[j] = suspensos escolhidos pelo jogador j (proibidos para o outro). */
  const makeState = (picks: string[] | undefined, sp: [string[], string[]], f: 0 | 1): VState => {
    const g = gridFrom(db, opts, rng, picks);
    const st = newVState(g, names, cfg.roubo, f);
    st.susp = ai ? [cfg.susp ? aiSuspensions(db, st.rows, st.cols, opts) : [], sp[0]] : [sp[1], sp[0]];
    return st;
  };
  const afterGrid = (): Stage => (!cfg.susp ? { k: 'play' } : ai ? { k: 'susp', who: 0 } : { k: 'hand', to: 0, next: { k: 'susp', who: 0 } });
  const firstStage = (): Stage => (cfg.builder ? { k: 'build', picks: [] } : afterGrid());

  const [stage, setStage] = useState<Stage>(firstStage);
  const [vs, setVs] = useState<VState | null>(() => (!cfg.builder && !cfg.susp ? makeState(undefined, [[], []], 0) : null));

  const startPlay = (picks: string[] | undefined, sp: [string[], string[]], f: 0 | 1 = first) => {
    setVs(makeState(picks, sp, f));
    setSel(null);
    setStage({ k: 'play' });
  };

  // vez do computador
  useEffect(() => {
    if (!ai || !vs || stage.k !== 'play' || vs.winner !== null || vs.turn !== 1) return;
    const id = setTimeout(() => {
      const s = structuredClone(vs);
      const m = aiMove(db, s, opts, rng);
      const p = m ? db.byId.get(m.pid) : undefined;
      if (!m || !applyMove(db, s, 1, m.cell, m.pid).ok) passTurn(s, 1);
      else setFlash(`Computador respondeu ${p?.name ?? '?'}. ${s.msg}`);
      setVs(s);
      if (s.winner !== null) finishRound(s);
    }, 1300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ai, vs, stage.k, db, opts, rng]);

  // construtor: o computador escolhe a parte dele
  useEffect(() => {
    if (!ai || stage.k !== 'build' || stage.picks.length >= 6) return;
    const k = stage.picks.length;
    if ((k + first) % 2 !== 1) return;
    const id = setTimeout(() => {
      const rows = stage.picks.filter((_, i) => BUILD_ORDER[i] === 'row').map((key) => byKey(db, key)!);
      const cols = stage.picks.filter((_, i) => BUILD_ORDER[i] === 'col').map((key) => byKey(db, key)!);
      const offers = builderOffers(db, opts, rows, cols, BUILD_ORDER[k], rng);
      if (!offers.length) return setStage({ k: 'build', picks: [] });
      pickBuild([...stage.picks, offers[0].key]);
    }, 900);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ai, stage, first]);

  function pickBuild(picks: string[]) {
    if (picks.length < 6) return setStage({ k: 'build', picks });
    setBuiltPicks(picks);
    const nx = afterGrid();
    if (nx.k === 'play') startPlay(picks, susp);
    else setStage(nx);
  }

  function finishRound(s: VState) {
    if (s.winner === 0 || s.winner === 1) {
      const w = s.winner;
      setSeries((x) => {
        const n = [...x] as [number, number];
        n[w]++;
        return n;
      });
    }
  }

  const answer = (p: Player) => {
    if (!vs || sel === null) return;
    const s = structuredClone(vs);
    const r = applyMove(db, s, s.turn, sel, p.id);
    if (!r.ok) return setFlash(r.msg);
    setFlash('');
    setSel(null);
    setVs(s);
    if (s.winner !== null) finishRound(s);
  };

  const rematch = () => {
    const f: 0 | 1 = first ? 0 : 1;
    setFirst(f);
    setSusp([[], []]);
    setBuiltPicks(undefined);
    setFlash('');
    const st = firstStage();
    if (st.k === 'play') startPlay(undefined, [[], []], f);
    else {
      setVs(null);
      setStage(st);
    }
  };

  const end = () => {
    const won = ai ? series[0] > series[1] : true;
    onFinish({
      score: ai ? series[0] * 150 + (won ? 100 : 0) : (series[0] + series[1]) * 50,
      correct: ai ? series[0] : series[0] + series[1],
      total: series[0] + series[1] || 1,
      won,
      summary: `${names[0]} ${series[0]} × ${series[1]} ${names[1]}`,
      lines: vs ? vs.cells.map((c, i) => `Casa ${i + 1}: ${c ? `${db.byId.get(c.pid)?.name} (${c.who ? 'O' : 'X'})` : '—'}`) : [],
    });
  };

  /* ---- telas antes do jogo ---- */
  if (stage.k === 'build') {
    const chooserOf = (k: number) => ((k + first) % 2) as 0 | 1;
    return (
      <div className="mx-auto max-w-xl space-y-3">
        <p className="text-center text-sm text-mute">
          Construtor de grade: {names[0]} e {names[1]} escolhem as condições, uma de cada vez.
        </p>
        <GridBuilder db={db} opts={opts} rng={rng} names={names} picks={stage.picks} chooserOf={chooserOf} canChoose={(k) => !ai || chooserOf(k) === 0} onPick={(key) => pickBuild([...stage.picks, key])} onReset={() => setStage({ k: 'build', picks: [] })} />
        <button className="btn-ghost w-full" onClick={onBack}>
          Voltar às opções
        </button>
      </div>
    );
  }
  if (stage.k === 'hand') return <HandOff to={names[stage.to]} onGo={() => setStage(stage.next)} />;
  if (stage.k === 'susp') {
    const who = stage.who;
    return (
      <SuspPick
        key={who}
        db={db}
        title={`${names[who]}: suspensões`}
        hint={ai ? 'Escolha até 3 jogadores que o computador não poderá usar. Ele também escolheu até 3 que você não pode usar (você descobre se tentar).' : undefined}
        onDone={(ids) => {
          const sp = [...susp] as [string[], string[]];
          sp[who] = ids;
          setSusp(sp);
          if (!ai && who === 0) return setStage({ k: 'hand', to: 1, next: { k: 'susp', who: 1 } });
          if (!ai) return setStage({ k: 'hand', to: first, next: { k: 'play' } }), setVs(makeState(builtPicks, sp, first));
          startPlay(builtPicks, sp);
        }}
      />
    );
  }
  if (!vs) return null;

  const myTurn = !ai || vs.turn === 0;
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <VelhaTop s={vs} series={series} />
      <VelhaBoard
        db={db}
        s={vs}
        sel={sel}
        canPick={(i) => myTurn && vs.winner === null && !cellBlock(vs, vs.turn, i)}
        onCell={(i) => {
          setSel(i);
          setFlash('');
        }}
      />
      <p className="min-h-6 text-center text-sm text-mute" aria-live="polite">
        {flash || vs.msg}
      </p>
      {vs.winner === null ? (
        myTurn ? (
          <>
            <VelhaAnswer db={db} s={vs} sel={sel} mc={cfg.mc} opts={opts} rng={rng} who={vs.turn} onAnswer={answer} />
            <div className="grid grid-cols-2 gap-2">
              <button
                className="btn-ghost"
                onClick={() => {
                  const s = structuredClone(vs);
                  passTurn(s, s.turn);
                  setSel(null);
                  setVs(s);
                }}
              >
                Passar a vez
              </button>
              <button
                className="btn-ghost"
                onClick={() => {
                  const s = structuredClone(vs);
                  giveUp(s, s.turn);
                  setVs(s);
                  finishRound(s);
                }}
              >
                Desistir
              </button>
            </div>
          </>
        ) : (
          <p className="text-center font-bold text-gold">O computador está pensando…</p>
        )
      ) : (
        <div className="card space-y-2 p-4 text-center">
          <p className="h-display text-3xl">{vs.winner === 'velha' ? 'Deu velha!' : `${vs.names[vs.winner]} venceu!`}</p>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-neon" onClick={rematch}>
              Revanche
            </button>
            <button className="btn-ghost" onClick={end}>
              Encerrar
            </button>
          </div>
        </div>
      )}
      {(vs.susp[0].length > 0 || vs.susp[1].length > 0) && (
        <p className="text-center text-xs text-dim">
          Suspensões em jogo: {vs.susp[0].length} para {vs.names[0]} · {vs.susp[1].length} para {vs.names[1]} (escondidas)
        </p>
      )}
    </div>
  );

}
