/**
 * Simulador de partida do TANA FUT.
 *
 * A partida é gerada minuto a minuto e de forma determinística (mesma semente = mesmos lances),
 * para que todos os aparelhos de uma sala vejam exatamente o mesmo jogo.
 * - Os gols de cada minuto vêm de fora (o anfitrião do leilão decide) ou de `decideGoals` (drafts).
 * - `minuteScript` transforma um minuto em lances: passes, conduções, desarmes, finalizações,
 *   defesas e gols, com a bola começando e terminando em pontos conhecidos para não dar saltos.
 * - `positions` diz onde cada um dos 22 jogadores está num instante, a partir da bola.
 *
 * Coordenadas do campo em metros: x de 0 a 105 (o time 0 ataca para x = 105), y de 0 a 68.
 */
import { makeRng, type Rng } from './rng';

export type Role = 'GOL' | 'DEF' | 'MEI' | 'ATA';
export const PITCH_L = 105;
export const PITCH_W = 68;
const CX = PITCH_L / 2,
  CY = PITCH_W / 2;

export interface MPlayer {
  id: string;
  name: string;
  /** Nome curto para o campo (sobrenome). */
  short: string;
  num: number;
  role: Role;
  /** Posição base no próprio campo: bx de 0 (própria meta) a 1 (meta rival); by de 0 a 1 na largura. */
  bx: number;
  by: number;
}

export interface MTeam {
  name: string;
  color: string;
  color2: string;
  players: MPlayer[];
}

export interface MGoal {
  min: number;
  team: 0 | 1;
  scorer: string;
}

export type KFKind = 'start' | 'pass' | 'carry' | 'tackle' | 'shot' | 'goal' | 'save' | 'out' | 'kick' | 'cross';
export interface KF {
  /** Segundo da partida (minuto × 60 + segundo). */
  t: number;
  x: number;
  y: number;
  team: 0 | 1;
  /** Índice do jogador com a bola ao chegar neste ponto (-1: bola solta/no gol). */
  holder: number;
  kind: KFKind;
}

export type NarrKind = 'goal' | 'save' | 'miss' | 'tackle' | 'whistle';
export interface Narr {
  t: number;
  min: number;
  team: 0 | 1;
  kind: NarrKind;
  text: string;
  player?: string;
}

export interface Strength {
  atk: number;
  def: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lastName = (n: string) => {
  const parts = n.trim().split(/\s+/);
  if (parts.length <= 1) return n;
  const last = parts[parts.length - 1];
  return last.length <= 2 || /^(Jr\.?|Júnior|Junior|Filho|Neto)$/i.test(last) ? parts.slice(-2).join(' ') : last;
};
export const shortName = lastName;

/** Monta a escalação a partir das linhas da formação (de trás para frente: goleiro primeiro). */
export function layoutRows(rows: { id: string; name: string; num?: number; role: Role }[][]): MPlayer[] {
  const out: MPlayer[] = [];
  const outfieldRows = rows.filter((r) => !(r.length === 1 && r[0].role === 'GOL'));
  let ri = 0;
  const k = outfieldRows.length;
  rows.forEach((row) => {
    const isGK = row.length === 1 && row[0].role === 'GOL';
    const depth = isGK ? 0.045 : k <= 1 ? 0.4 : 0.2 + (ri * 0.44) / (k - 1);
    if (!isGK) ri++;
    row.forEach((p, ci) => {
      const by = row.length === 1 ? 0.5 : 0.12 + (ci * 0.76) / (row.length - 1);
      out.push({ id: p.id, name: p.name, short: lastName(p.name), num: p.num ?? 0, role: p.role, bx: depth, by });
    });
  });
  // números de camisa: 1 no goleiro, depois na ordem
  let n = 2;
  for (const p of out) if (!p.num) p.num = p.role === 'GOL' ? 1 : n++;
  return out;
}

/** Cor dos goleiros: diferente dos dois times. */
export function keeperColors(a: string, b: string): [string, string] {
  const opts = ['#a78bfa', '#f97316', '#ec4899', '#06b6d4', '#111111', '#e5e7eb'];
  const ok = opts.filter((c) => colorDist(c, a) >= 110 && colorDist(c, b) >= 110);
  return [ok[0] ?? '#111111', ok[1] ?? ok[0] ?? '#e5e7eb'];
}

/** Cores dos dois times, garantindo contraste entre eles. */
export function kitColors(a: string[] | undefined, b: string[] | undefined): [[string, string], [string, string]] {
  const ca: [string, string] = [a?.[0] ?? '#22E57A', a?.[1] ?? a?.[0] ?? '#0b1a12'];
  let cb: [string, string] = [b?.[0] ?? '#F5C542', b?.[1] ?? b?.[0] ?? '#1a1300'];
  if (colorDist(ca[0], cb[0]) < 90) cb = colorDist(ca[0], cb[1]) >= 90 ? [cb[1], cb[0]] : colorDist(ca[0], '#ffffff') >= 90 ? ['#ffffff', '#111111'] : ['#111111', '#ffffff'];
  return [ca, cb];
}
function rgb(h: string) {
  const n = parseInt(h.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function colorDist(a: string, b: string) {
  const [r1, g1, b1] = rgb(a),
    [r2, g2, b2] = rgb(b);
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

/* ---------------- Gols (para os drafts; o leilão decide no anfitrião) ---------------- */
const SCORE_W: Record<Role, number> = { ATA: 6, MEI: 3, DEF: 0.8, GOL: 0.02 };
export function pickScorer(team: MTeam, rng: Rng): string {
  const tot = team.players.reduce((a, p) => a + SCORE_W[p.role], 0);
  let r = rng() * tot;
  for (const p of team.players) if ((r -= SCORE_W[p.role]) <= 0) return p.name;
  return team.players[0]?.name ?? '?';
}

/** Gols minuto a minuto, com a mesma fórmula do campeonato do leilão. */
export function decideGoals(seed: string, teams: [MTeam, MTeam], power: [Strength, Strength], k = 1.35): MGoal[] {
  const goals: MGoal[] = [];
  for (let min = 1; min <= 90; min++) {
    const rng = makeRng(`${seed}:gol:${min}`);
    if (rng() < (k * Math.exp((power[0].atk - power[1].def) / 11)) / 90) goals.push({ min, team: 0, scorer: pickScorer(teams[0], rng) });
    if (rng() < (k * Math.exp((power[1].atk - power[0].def) / 11)) / 90) goals.push({ min, team: 1, scorer: pickScorer(teams[1], rng) });
  }
  return goals;
}

/* ---------------- Posições dos 22 ---------------- */
/** Fração "para frente" de x, vista pelo time: 0 = própria meta, 1 = meta rival. */
const fwd = (team: 0 | 1, x: number) => (team === 0 ? x / PITCH_L : 1 - x / PITCH_L);
const toX = (team: 0 | 1, f: number) => (team === 0 ? f * PITCH_L : PITCH_L - f * PITCH_L);
const goalX = (team: 0 | 1) => (team === 0 ? PITCH_L : 0); // meta que o time ataca

export interface Pt {
  x: number;
  y: number;
}

/** Posição "natural" de um jogador dado onde está a bola e quem tem a posse. */
function natural(team: 0 | 1, p: MPlayer, ball: Pt, poss: 0 | 1, t: number, idx: number): Pt {
  const bf = fwd(team, ball.x);
  if (p.role === 'GOL') {
    const f = clamp(0.03 + Math.max(0, bf - 0.45) * 0.1, 0.015, 0.11);
    return { x: toX(team, f), y: CY + (ball.y - CY) * 0.18 };
  }
  const attacking = poss === team;
  const shift = (bf - 0.5) * 0.62 + (attacking ? 0.07 : -0.05);
  const f = clamp(p.bx + shift, 0.06, attacking ? 0.93 : 0.8);
  const y = p.by * PITCH_W + (ball.y - p.by * PITCH_W) * (attacking ? 0.12 : 0.28);
  const wob = Math.sin(t * 0.37 + idx * 1.9) * 0.9;
  return { x: toX(team, f) + wob, y: clamp(y + Math.cos(t * 0.29 + idx) * 0.8, 2, PITCH_W - 2) };
}

/**
 * Onde estão os jogadores num instante.
 * `holder` (time, índice) fica com a bola; o defensor mais perto pressiona.
 */
export function positions(teams: [MTeam, MTeam], ball: Pt, poss: 0 | 1, holder: [0 | 1, number] | null, t: number): [Pt[], Pt[]] {
  const out: [Pt[], Pt[]] = [teams[0].players.map((p, i) => natural(0, p, ball, poss, t, i)), teams[1].players.map((p, i) => natural(1, p, ball, poss, t, i + 11))];
  if (holder && out[holder[0]][holder[1]]) {
    const dir = holder[0] === 0 ? -1 : 1;
    out[holder[0]][holder[1]] = { x: ball.x + dir * 0.9, y: ball.y + 0.5 };
  }
  // pressão: o jogador de linha do time sem a bola mais perto dela vai em cima
  const def: 0 | 1 = poss === 0 ? 1 : 0;
  let best = -1,
    bd = 1e9;
  out[def].forEach((q, i) => {
    if (teams[def].players[i].role === 'GOL') return;
    const d = (q.x - ball.x) ** 2 + (q.y - ball.y) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  if (best >= 0) {
    const q = out[def][best];
    const k = Math.sqrt(bd) < 25 ? 0.62 : 0.3;
    out[def][best] = { x: q.x + (ball.x - q.x) * k + (def === 0 ? -1.6 : 1.6) * k, y: q.y + (ball.y - q.y) * k };
  }
  return out;
}

/** Ponto onde o jogador recebe a bola (ponto fixo: a posição depende da bola, que vai até ele). */
function receivePoint(teams: [MTeam, MTeam], team: 0 | 1, i: number, from: Pt, t: number, nudge: number): Pt {
  let b = from;
  for (let k = 0; k < 3; k++) b = natural(team, teams[team].players[i], b, team, t, team * 11 + i);
  const forward = team === 0 ? 1 : -1;
  return { x: clamp(b.x + forward * nudge, 1.5, PITCH_L - 1.5), y: clamp(b.y, 2, PITCH_W - 2) };
}

/* ---------------- Estado no começo de cada minuto ---------------- */
interface Start {
  x: number;
  y: number;
  team: 0 | 1;
  holder: number;
}

function kickoffHolder(team: MTeam) {
  let i = team.players.findIndex((p) => p.role === 'ATA');
  if (i < 0) i = team.players.findIndex((p) => p.role === 'MEI');
  return Math.max(0, i);
}

/** Onde a bola está no começo do minuto `min` (1..90). Depois de gol: saída no meio-campo. */
export function startOf(seed: string, teams: [MTeam, MTeam], min: number, goals: MGoal[], strength: [Strength, Strength]): Start {
  if (min <= 1) return { x: CX, y: CY, team: 0, holder: kickoffHolder(teams[0]) };
  if (min === 46) return { x: CX, y: CY, team: 1, holder: kickoffHolder(teams[1]) };
  const prev = goals.filter((g) => g.min === min - 1);
  if (prev.length) {
    const conceded: 0 | 1 = prev[prev.length - 1].team === 0 ? 1 : 0;
    return { x: CX, y: CY, team: conceded, holder: kickoffHolder(teams[conceded]) };
  }
  const rng = makeRng(`${seed}:ini:${min}`);
  const share0 = clamp(0.5 + (strength[0].atk + strength[0].def - strength[1].atk - strength[1].def) / 80, 0.3, 0.7);
  const team: 0 | 1 = rng() < share0 ? 0 : 1;
  const outfield = teams[team].players.map((p, i) => ({ p, i })).filter((x) => x.p.role !== 'GOL');
  const pick = outfield.length ? outfield[Math.floor(rng() * outfield.length)].i : 0;
  const guess = { x: toX(team, 0.3 + rng() * 0.4), y: 10 + rng() * 48 };
  const at = receivePoint(teams, team, pick, guess, min * 60, 0);
  return { x: at.x, y: at.y, team, holder: pick };
}

/* ---------------- Lances de um minuto ---------------- */
export interface Script {
  min: number;
  kfs: KF[];
  narr: Narr[];
}

const T = {
  pass: ['toca para', 'passa para', 'acha', 'abre com'],
  save: ['defende firme', 'espalma para escanteio', 'segura em dois tempos', 'faz grande defesa'],
  miss: ['manda por cima', 'chuta para fora', 'pega mal na bola', 'tira demais e vai para fora'],
  tackle: ['desarma', 'rouba a bola de', 'intercepta o passe de', 'dá o bote em'],
};

/**
 * Gera os lances do minuto `min` (1..90).
 * @param n quantos lances (passes/conduções) cabem no minuto; o leilão usa poucos (o minuto dura 0,6 s).
 */
export function minuteScript(seed: string, teams: [MTeam, MTeam], min: number, goals: MGoal[], strength: [Strength, Strength], n = 5): Script {
  const rng = makeRng(`${seed}:lance:${min}`);
  const t0 = (min - 1) * 60;
  const st = startOf(seed, teams, min, goals, strength);
  const end = startOf(seed, teams, min + 1, goals, strength);
  const mine = goals.filter((g) => g.min === min);
  const kfs: KF[] = [{ t: t0, x: st.x, y: st.y, team: st.team, holder: st.holder, kind: 'start' }];
  const narr: Narr[] = [];
  let cur = { ...st };
  const P = (team: 0 | 1, i: number) => teams[team].players[i];
  const nameOf = (team: 0 | 1, i: number) => P(team, i)?.name ?? '';

  // Lista de ações, sem tempo; os tempos são distribuídos no fim.
  type Act = { x: number; y: number; team: 0 | 1; holder: number; kind: KFKind; w: number; narr?: Omit<Narr, 't' | 'min'> };
  const acts: Act[] = [];
  const push = (a: Act) => {
    acts.push(a);
    cur = { x: a.x, y: a.y, team: a.team, holder: a.holder };
  };

  const passTo = (team: 0 | 1, target: number, nudge = 0, kind: KFKind = 'pass') => {
    const at = receivePoint(teams, team, target, cur, t0 + 30, nudge);
    push({ ...at, team, holder: target, kind, w: kind === 'carry' ? 1.1 : 1 });
  };

  /** Escolhe um companheiro, de preferência à frente. `push` empurra para o ataque. */
  const mate = (team: 0 | 1, from: number, push: number) => {
    const ps = teams[team].players;
    const fromF = from >= 0 && ps[from] ? ps[from].bx : 0.3;
    let tot = 0;
    const ws = ps.map((p, i) => {
      if (i === from || p.role === 'GOL') return 0;
      const ahead = p.bx - fromF;
      const w = Math.max(0.05, 1 + ahead * 4 * push) * (p.role === 'ATA' ? 1 + push : 1);
      tot += w;
      return w;
    });
    if (tot <= 0) return Math.max(0, from);
    let r = rng() * tot;
    for (let i = 0; i < ws.length; i++) if ((r -= ws[i]) <= 0) return i;
    return ws.findIndex((w) => w > 0);
  };

  const steal = (to: 0 | 1) => {
    const from = cur.team,
      victim = cur.holder;
    const ps = teams[to].players;
    // o defensor mais perto da bola rouba
    let best = 0,
      bd = 1e9;
    ps.forEach((p, i) => {
      if (p.role === 'GOL') return;
      const q = natural(to, p, cur, from, t0 + 30, i);
      const d = (q.x - cur.x) ** 2 + (q.y - cur.y) ** 2;
      if (d < bd) {
      bd = d;
      best = i;
    }
    });
    const at = { x: clamp(cur.x + (to === 0 ? 1.5 : -1.5), 2, PITCH_L - 2), y: cur.y };
    push({ ...at, team: to, holder: best, kind: 'tackle', w: 0.8, narr: victim >= 0 && rng() < 0.3 ? { team: to, kind: 'tackle', text: `${nameOf(to, best)} ${T.tackle[Math.floor(rng() * T.tackle.length)]} ${nameOf(from, victim)}`, player: nameOf(to, best) } : undefined });
  };

  /** Jogada que termina em finalização. result: 'goal' | 'save' | 'miss'. */
  const attack = (team: 0 | 1, scorerName: string | null, result: 'goal' | 'save' | 'miss') => {
    if (cur.team !== team) {
      if (cur.holder >= 0 && fwd(cur.team, cur.x) > 0.6) steal(team);
      else steal(team);
    }
    // construção: 1 a 2 passes para frente
    const steps = 1 + (rng() < 0.5 ? 1 : 0);
    for (let s = 0; s < steps; s++) passTo(team, mate(team, cur.holder, 1.4), 4 + s * 3);
    let si = scorerName ? teams[team].players.findIndex((p) => p.name === scorerName) : -1;
    if (si < 0) si = mate(team, cur.holder, 2);
    let assist = -1;
    if (si !== cur.holder) {
      assist = cur.holder;
      // o finalizador recebe dentro ou na entrada da área
      const f = 0.82 + rng() * 0.1;
      const y = CY + (rng() - 0.5) * 26;
      push({ x: toX(team, f), y, team, holder: si, kind: rng() < 0.35 ? 'cross' : 'pass', w: 1.1 });
    } else {
      push({ x: toX(team, 0.84 + rng() * 0.06), y: CY + (rng() - 0.5) * 20, team, holder: si, kind: 'carry', w: 1.2 });
    }
    const shooter = nameOf(team, si);
    const gx = goalX(team);
    const opp: 0 | 1 = team === 0 ? 1 : 0;
    const gk = Math.max(0, teams[opp].players.findIndex((p) => p.role === 'GOL'));
    if (result === 'goal') {
      const gy = CY + (rng() - 0.5) * 6.4;
      push({ x: gx + (team === 0 ? 0.8 : -0.8), y: gy, team, holder: -1, kind: 'goal', w: 0.5, narr: { team, kind: 'goal', text: assist >= 0 ? `GOL! ${shooter} marca, assistência de ${nameOf(team, assist)}` : `GOL! ${shooter} marca`, player: shooter } });
    } else if (result === 'save') {
      const gy = CY + (rng() - 0.5) * 5;
      push({ x: gx + (team === 0 ? -1.2 : 1.2), y: gy, team: opp, holder: gk, kind: 'save', w: 0.5, narr: { team: opp, kind: 'save', text: `${shooter} finaliza e ${nameOf(opp, gk)} ${T.save[Math.floor(rng() * T.save.length)]}`, player: nameOf(opp, gk) } });
    } else {
      const gy = rng() < 0.5 ? CY - 6 - rng() * 8 : CY + 6 + rng() * 8;
      push({ x: gx + (team === 0 ? 1.5 : -1.5), y: gy, team: opp, holder: -1, kind: 'out', w: 0.5, narr: { team, kind: 'miss', text: `${shooter} ${T.miss[Math.floor(rng() * T.miss.length)]}`, player: shooter } });
      // tiro de meta
      push({ x: toX(opp, 0.05), y: CY + (rng() - 0.5) * 10, team: opp, holder: gk, kind: 'kick', w: 0.7 });
    }
  };

  if (mine.length) {
    // pequeno toque antes, depois a jogada do gol (até 2 gols no mesmo minuto)
    if (rng() < 0.6 && cur.holder >= 0) passTo(cur.team, mate(cur.team, cur.holder, 0.4));
    mine.slice(0, 2).forEach((g, k) => {
      if (k > 0) {
        const conceded: 0 | 1 = mine[k - 1].team === 0 ? 1 : 0;
        push({ x: CX, y: CY, team: conceded, holder: kickoffHolder(teams[conceded]), kind: 'kick', w: 1.2 });
      }
      attack(g.team, g.scorer, 'goal');
    });
  } else {
    // posse normal, às vezes com finalização
    const diff = (strength[0].atk - strength[1].def - (strength[1].atk - strength[0].def)) / 40;
    const chance = rng() < 0.32;
    const steps = Math.max(1, n - (chance ? 3 : 0));
    for (let s = 0; s < steps; s++) {
      const team = cur.team;
      const oppDef = strength[team === 0 ? 1 : 0].def,
        myAtk = strength[team].atk;
      const lose = clamp(0.2 + (oppDef - myAtk) / 120, 0.08, 0.36);
      if (cur.holder < 0) passTo(team, mate(team, -1, 0.5));
      else if (rng() < lose) steal(team === 0 ? 1 : 0);
      else if (rng() < 0.25) {
        // condução
        const ahead = clamp(fwd(team, cur.x) + 0.05 + rng() * 0.06, 0.05, 0.85);
        push({ x: toX(team, ahead), y: clamp(cur.y + (rng() - 0.5) * 10, 3, PITCH_W - 3), team, holder: cur.holder, kind: 'carry', w: 1.1 });
      } else passTo(team, mate(team, cur.holder, 0.7));
    }
    if (chance) {
      const team: 0 | 1 = rng() < clamp(0.5 + diff, 0.25, 0.75) ? 0 : 1;
      attack(team, null, rng() < 0.55 ? 'save' : 'miss');
    }
  }
  // fecha o minuto exatamente onde o próximo começa
  const endIsKickoff = end.x === CX && end.y === CY && (min === 45 || goals.some((g) => g.min === min));
  if (min < 90) {
    if (endIsKickoff) push({ x: end.x, y: end.y, team: end.team, holder: end.holder, kind: 'kick', w: 1.4 });
    else if (end.team !== cur.team) {
      push({ x: end.x, y: end.y, team: end.team, holder: end.holder, kind: 'tackle', w: 1 });
    } else push({ x: end.x, y: end.y, team: end.team, holder: end.holder, kind: 'pass', w: 1 });
  }

  // tempos: distribui pelo minuto, com peso por tipo; gol "segura" a bola na rede
  const totalW = acts.reduce((a, x) => a + x.w, 0) + (acts.some((a) => a.kind === 'goal') ? 1.6 : 0) + 0.3;
  let acc = 0.15;
  for (const a of acts) {
    acc += a.w;
    const t = t0 + (acc / totalW) * 60;
    kfs.push({ t, x: a.x, y: a.y, team: a.team, holder: a.holder, kind: a.kind });
    if (a.kind === 'goal') {
      acc += 1.6;
      kfs.push({ t: t0 + (acc / totalW) * 60, x: a.x, y: a.y, team: a.team, holder: -1, kind: 'goal' });
    }
    if (a.narr) narr.push({ ...a.narr, t, min });
  }
  if (min === 45) narr.push({ t: t0 + 59.9, min, team: 0, kind: 'whistle', text: 'Fim do primeiro tempo' });
  if (min === 90) narr.push({ t: t0 + 59.9, min, team: 0, kind: 'whistle', text: 'Fim de jogo' });
  return { min, kfs, narr };
}

/* ---------------- Interpolação ---------------- */
export interface Frame {
  ball: Pt;
  poss: 0 | 1;
  holder: [0 | 1, number] | null;
  /** Gol acabou de sair (para a faixa "GOL!"). */
  goal: boolean;
  kind: KFKind;
}

const ease = (u: number) => u * u * (3 - 2 * u);

/** Estado da bola no segundo `t` dentro do roteiro do minuto. */
export function frameAt(sc: Script, t: number): Frame {
  const k = sc.kfs;
  let i = 0;
  while (i < k.length - 1 && k[i + 1].t <= t) i++;
  const a = k[i],
    b = k[i + 1];
  if (!b) return { ball: { x: a.x, y: a.y }, poss: a.team, holder: a.holder >= 0 ? [a.team, a.holder] : null, goal: a.kind === 'goal', kind: a.kind };
  const u = clamp((t - a.t) / Math.max(0.001, b.t - a.t), 0, 1);
  const e = b.kind === 'carry' ? u : ease(u);
  const ball = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
  // durante a condução o jogador leva a bola; no passe ninguém está com ela
  const holder: [0 | 1, number] | null = b.kind === 'carry' && b.holder >= 0 ? [b.team, b.holder] : u < 0.12 && a.holder >= 0 ? [a.team, a.holder] : u > 0.92 && b.holder >= 0 ? [b.team, b.holder] : null;
  const poss = u < 0.5 ? a.team : b.team;
  return { ball, poss, holder, goal: a.kind === 'goal', kind: b.kind };
}

/** Placar até o segundo `t` (gols contam quando a bola entra). */
export function scoreAt(scripts: Script[], t: number): [number, number] {
  const s: [number, number] = [0, 0];
  for (const sc of scripts) for (const n of sc.narr) if (n.kind === 'goal' && n.t <= t) s[n.team]++;
  return s;
}
