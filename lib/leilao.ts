/**
 * Leilão TANA: motor do jogo. Roda no aparelho do anfitrião, que é a fonte da verdade da sala.
 * Fases: saguão → contagem → leilão → escalação → campeonato → fim.
 */
import type { DB } from './data';
import { tanaIndex } from './data';
import type { Player, Pos } from './types';
import { makeRng, shuffle, type Rng } from './rng';

export const BUDGET = 100;
export const LOT_TIME = 10_000; // duração do lote
export const BID_FLOOR = 3_000; // todo lance garante pelo menos 3 s no relógio
export const PLACE_TIME = 15_000; // tempo para escalar o jogador arrematado
export const LINEUP_TIME = 45_000; // fase de escalação
export const COUNTDOWN = 5_000; // contagem antes do leilão
export const MIN_MS = 900; // 1 minuto de jogo = 0,9 s (partida de ~81 s, dá para assistir no campo)
export const BREAK_MS = 8_000; // intervalo entre rodadas
export const IDLE_BOT_MS = 180_000; // 3 min parado no leilão: bot assume

export type PoolId = 'brasil' | 'europa' | 'lendas' | 'selecoes' | 'americas';
export type Format = 'pc' | 'mm' | 'ambos';
export type Postura = 'ataque' | 'equilibrado' | 'defesa' | 'pressao';
export type Estilo = 'equilibrado' | 'toque' | 'contra' | 'longa' | 'pontas' | 'chute';
export type Size = '5' | '11';
export type Slot = 'GOL' | 'LD' | 'ZAG' | 'LE' | 'VOL' | 'MC' | 'MEI' | 'PD' | 'PE' | 'ATA' | 'DEF' | 'MEIO' | 'FRENTE';

export const FORMAT_LABEL: Record<Format, string> = { pc: 'Pontos corridos', mm: 'Mata-mata', ambos: 'Pontos corridos + mata-mata' };
export const POSTURA_LABEL: Record<Postura, string> = { ataque: 'Atacar', equilibrado: 'Equilibrado', defesa: 'Defender', pressao: 'Pressão total' };
export const ESTILO_LABEL: Record<Estilo, string> = { equilibrado: 'Jogo equilibrado', toque: 'Toque de bola', contra: 'Contra-ataque', longa: 'Bola longa', pontas: 'Jogo pelas pontas', chute: 'Chute de fora' };
export const SLOT_SHORT: Record<Slot, string> = { GOL: 'GOL', LD: 'LD', ZAG: 'ZAG', LE: 'LE', VOL: 'VOL', MC: 'MC', MEI: 'MEI', PD: 'PD', PE: 'PE', ATA: 'ATA', DEF: 'DEF', MEIO: 'MEI', FRENTE: 'ATA' };

/** Formações: linhas de trás para frente. */
export const FORMATIONS: Record<Size, Record<string, Slot[][]>> = {
  '11': {
    '4-4-2': [['GOL'], ['LE', 'ZAG', 'ZAG', 'LD'], ['PE', 'MC', 'MC', 'PD'], ['ATA', 'ATA']],
    '4-3-3': [['GOL'], ['LE', 'ZAG', 'ZAG', 'LD'], ['MC', 'VOL', 'MC'], ['PE', 'ATA', 'PD']],
    '4-2-3-1': [['GOL'], ['LE', 'ZAG', 'ZAG', 'LD'], ['VOL', 'VOL'], ['PE', 'MEI', 'PD'], ['ATA']],
    '4-1-4-1': [['GOL'], ['LE', 'ZAG', 'ZAG', 'LD'], ['VOL'], ['PE', 'MC', 'MC', 'PD'], ['ATA']],
    '3-5-2': [['GOL'], ['ZAG', 'ZAG', 'ZAG'], ['PE', 'VOL', 'MEI', 'VOL', 'PD'], ['ATA', 'ATA']],
    '3-4-3': [['GOL'], ['ZAG', 'ZAG', 'ZAG'], ['PE', 'MC', 'MC', 'PD'], ['ATA', 'ATA', 'ATA']],
    '5-3-2': [['GOL'], ['LE', 'ZAG', 'ZAG', 'ZAG', 'LD'], ['MC', 'VOL', 'MC'], ['ATA', 'ATA']],
    '4-2-4': [['GOL'], ['LE', 'ZAG', 'ZAG', 'LD'], ['MC', 'MC'], ['PE', 'ATA', 'ATA', 'PD']],
  },
  '5': {
    '1-2-1': [['GOL'], ['DEF'], ['MEIO', 'MEIO'], ['FRENTE']],
    '2-1-1': [['GOL'], ['DEF', 'DEF'], ['MEIO'], ['FRENTE']],
    '1-1-2': [['GOL'], ['DEF'], ['MEIO'], ['FRENTE', 'FRENTE']],
    '2-2': [['GOL'], ['DEF', 'DEF'], ['FRENTE', 'FRENTE']],
  },
};
export const DEFAULT_FORMATION: Record<Size, string> = { '11': '4-3-3', '5': '1-2-1' };
export const slotsOf = (size: Size, f: string): Slot[] => (FORMATIONS[size][f] ?? FORMATIONS[size][DEFAULT_FORMATION[size]]).flat();
export const squadSize = (s: Size) => (s === '5' ? 5 : 11);
export const lotsPerManager = (s: Size) => (s === '5' ? 6 : 13);

/* ---------------- Posições ---------------- */
const NATURAL: [RegExp, Slot[]][] = [
  [/goalkeeper/, ['GOL']],
  [/left[- ](wing[- ])?back/, ['LE']],
  [/right[- ](wing[- ])?back/, ['LD']],
  [/full[- ]back|wing[- ]back/, ['LE', 'LD']],
  [/centre[- ]back|center[- ]back|sweeper|libero/, ['ZAG']],
  [/defensive midfield/, ['VOL']],
  [/attacking midfield/, ['MEI']],
  [/central midfield/, ['MC']],
  [/left (midfield|wing)|left winger/, ['PE']],
  [/right (midfield|wing)|right winger/, ['PD']],
  [/winger|wide midfield/, ['PE', 'PD']],
  [/centre[- ]forward|center[- ]forward|striker/, ['ATA']],
  [/forward/, ['ATA']],
  [/^defender$/, ['ZAG', 'LD', 'LE']],
  [/midfielder/, ['MC', 'VOL', 'MEI']],
];
const GROUP_SLOTS: Record<Pos, Slot[]> = { GOL: ['GOL'], DEF: ['ZAG', 'LD', 'LE'], MEI: ['MC', 'VOL', 'MEI'], ATA: ['ATA', 'PE', 'PD'] };
const NEAR: Record<string, Slot[]> = {
  LD: ['ZAG', 'PD', 'LE'],
  LE: ['ZAG', 'PE', 'LD'],
  ZAG: ['LD', 'LE', 'VOL'],
  VOL: ['ZAG', 'MC'],
  MC: ['VOL', 'MEI'],
  MEI: ['MC', 'PE', 'PD', 'ATA'],
  PE: ['PD', 'MEI', 'ATA', 'LE'],
  PD: ['PE', 'MEI', 'ATA', 'LD'],
  ATA: ['MEI', 'PE', 'PD'],
};
const SECTOR: Record<Pos, Slot> = { GOL: 'GOL', DEF: 'DEF', MEI: 'MEIO', ATA: 'FRENTE' };

const natCache = new Map<string, Slot[]>();
/** Vagas em que o jogador rende a nota cheia. */
export function naturalSlots(p: Player): Slot[] {
  const c = natCache.get(p.id);
  if (c) return c;
  const out = new Set<Slot>();
  if (p.pos !== 'GOL')
    for (const raw of p.posList ?? (p.posDetail ? [p.posDetail] : []))
      for (const [re, sl] of NATURAL)
        if (re.test(raw.toLowerCase())) {
          sl.forEach((x) => x !== 'GOL' && out.add(x));
          break;
        }
  const group = GROUP_SLOTS[p.pos];
  let list = [...out].filter((x) => group.includes(x) || (p.pos === 'MEI' && (x === 'PE' || x === 'PD')) || (p.pos === 'ATA' && x === 'MEI'));
  if (!list.length) list = [group[0]];
  natCache.set(p.id, list);
  return list;
}

/** Quanto o jogador rende numa vaga: 1 na posição, 0,9 numa vizinha, 0,5 longe. Goleiro é só do gol. */
export function fit(p: Player, slot: Slot): number {
  if (slot === 'GOL' || p.pos === 'GOL') return slot === 'GOL' && p.pos === 'GOL' ? 1 : 0.3;
  if (slot === 'DEF' || slot === 'MEIO' || slot === 'FRENTE') return SECTOR[p.pos] === slot ? 1 : 0.5;
  const nat = naturalSlots(p);
  if (nat.includes(slot)) return 1;
  if (nat.some((n) => NEAR[n]?.includes(slot))) return 0.9;
  return 0.5;
}

/** Siglas das posições em que ele rende a nota cheia (para o cartão). */
export function slotTags(p: Player, size: Size): string[] {
  if (size === '5') return [SLOT_SHORT[SECTOR[p.pos]]];
  return naturalSlots(p).map((x) => SLOT_SHORT[x]);
}

/* ---------------- Ligas ---------------- */
const EUROPE_LEAGUES = /Premier League|La Liga|Série A|Serie A|Bundesliga|Ligue 1|Eredivisie|Liga Portugal|Turco/;
const AMERICAS = new Set(['Brasil', 'Argentina', 'Estados Unidos', 'México', 'Colômbia', 'Chile', 'Uruguai', 'Canadá', 'Equador', 'Peru', 'Paraguai']);

export interface PoolInfo {
  id: PoolId;
  name: string;
  desc: string;
  tone: string;
}
export const POOLS: PoolInfo[] = [
  { id: 'brasil', name: 'Brasileirão', desc: 'Só quem joga hoje na Série A e na Série B.', tone: 'from-[#0f8a43] to-[#0a5c2d] text-white' },
  { id: 'europa', name: 'Futebol Europeu', desc: 'Os craques em atividade nas grandes ligas da Europa.', tone: 'from-[#1d3fd8] to-[#0b1a7a] text-white' },
  { id: 'lendas', name: 'Os Maiores', desc: 'Lendas de todas as épocas, no auge.', tone: 'from-[#f3d27a] to-[#a8780f] text-[#1a1200]' },
  { id: 'selecoes', name: 'Seleções', desc: 'Os melhores jogadores de seleção em atividade.', tone: 'from-[#c8174f] to-[#7a0b2c] text-white' },
  { id: 'americas', name: 'Américas', desc: 'Quem joga no continente americano, do Brasil à MLS.', tone: 'from-[#0f8f8f] to-[#0a5555] text-white' },
];

export function poolPlayers(db: DB, id: PoolId): Player[] {
  const club = (p: Player) => (p.clubId ? db.clubById.get(p.clubId) : undefined);
  if (id === 'lendas') return db.famous.slice(0, 300);
  if (id === 'selecoes') return db.famous.filter((p) => p.active && p.national && (p.national.apps ?? 0) >= 5).slice(0, 400);
  if (id === 'europa') return db.famous.filter((p) => p.active && EUROPE_LEAGUES.test(club(p)?.league ?? '')).slice(0, 400);
  if (id === 'brasil') {
    // Só quem está na lista atual da Série A e B (sem aposentados, mulheres ou quem joga fora).
    const list = db.famous.filter((p) => p.brLeague);
    return list.length >= 100 ? list : db.famous.filter((p) => p.active && club(p)?.country === 'Brasil').slice(0, 450);
  }
  return db.famous.filter((p) => p.active && (AMERICAS.has(club(p)?.country ?? '') || (club(p)?.league ?? '').includes('Major League'))).slice(0, 450);
}

/** Clubes que podem ser escolhidos como escudo da sala (os do banco da liga). */
export function crestChoices(db: DB, id: PoolId): string[] {
  const count = new Map<string, number>();
  for (const p of poolPlayers(db, id)) if (p.clubId) count.set(p.clubId, (count.get(p.clubId) ?? 0) + 1);
  return [...count.entries()]
    .filter(([cid]) => db.clubById.get(cid)?.crest || db.clubById.get(cid)?.colors)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 32)
    .map(([cid]) => cid);
}

/* ---------------- Estado ---------------- */
export interface Manager {
  nick: string;
  bot: boolean;
  online: boolean;
  ready: boolean;
  crest?: string;
  budget: number;
  formation: string;
  lineup: (string | null)[];
  spent: Record<string, number>;
  postura: Postura;
  estilo: Estilo;
  auto: boolean; // um bot assumiu (inativo ou caiu)
  lastAct: number;
}

export interface Lot {
  id: string;
  price: number;
  leader?: string;
  deadline: number;
  passed: string[];
}

export interface Live {
  a: string;
  b: string;
  ga: number;
  gb: number;
  events: { min: number; team: 'a' | 'b'; scorer: string }[];
  pens?: [number, number];
  winner?: string;
  group?: number;
}

export interface Row {
  j: number;
  v: number;
  e: number;
  d: number;
  gp: number;
  gc: number;
  pts: number;
}

export interface Champ {
  stage: 'liga' | 'mata';
  groups: string[][];
  fixtures: [string, string, number][][];
  ri: number;
  table: Record<string, Row>;
  alive: string[];
  minute: number;
  live?: { title: string; matches: Live[]; startedAt: number };
  history: { title: string; matches: Live[] }[];
  nextAt: number;
}

export interface Chat {
  who: string;
  nick: string;
  text: string;
  at: number;
}

export interface LState {
  phase: 'lobby' | 'contagem' | 'leilao' | 'escalacao' | 'campeonato' | 'fim';
  host: string;
  leader: string;
  pool: PoolId;
  size: Size;
  format: Format;
  returno: 'auto' | 'sim' | 'nao';
  pens: 3 | 5;
  max: number;
  public: boolean;
  locked: boolean;
  hideOverall: boolean;
  hideMoney: boolean;
  managers: Record<string, Manager>;
  order: string[];
  kicked: string[];
  muted: string[];
  lots: string[];
  lotIdx: number;
  lot?: Lot;
  placing?: { who: string; player: string; deadline: number };
  startAt: number;
  feed: string[];
  chat: Chat[];
  champ?: Champ;
  champion?: string;
  seed: string;
  round: number;
}

export function newManager(nick: string, bot: boolean, size: Size, now: number): Manager {
  return { nick, bot, online: true, ready: bot, budget: BUDGET, formation: DEFAULT_FORMATION[size], lineup: Array(squadSize(size)).fill(null), spent: {}, postura: 'equilibrado', estilo: 'equilibrado', auto: false, lastAct: now };
}

export function blankState(host: string, nick: string, seed: string, now: number): LState {
  return {
    phase: 'lobby',
    host,
    leader: host,
    pool: 'brasil',
    size: '11',
    format: 'ambos',
    returno: 'auto',
    pens: 5,
    max: 8,
    public: true,
    locked: false,
    hideOverall: false,
    hideMoney: false,
    managers: { [host]: newManager(nick, false, '11', now) },
    order: [host],
    kicked: [],
    muted: [],
    lots: [],
    lotIdx: 0,
    startAt: 0,
    feed: [],
    chat: [],
    seed,
    round: 0,
  };
}

const BOT_NAMES = ['Prof. Pardal', 'Seu Madruga FC', 'Tio Patinhas', 'Zé Retranca', 'Dona Tática', 'Vovô Garrincha', 'Capitão Bola', 'Mister Prancheta', 'Doutor Esquema', 'Pé de Pano', 'Tia Zaga', 'Bigode Grosso', 'Mão de Alface', 'Chuteira Furada', 'Prof. Ferrolho'];
export function botName(s: LState) {
  const used = new Set(Object.values(s.managers).map((m) => m.nick));
  return BOT_NAMES.find((n) => !used.has(n)) ?? `Bot ${Object.keys(s.managers).length + 1}`;
}
export const playing = (s: LState) => s.order.filter((id) => s.managers[id]);
export const actsAsBot = (m: Manager) => m.bot || m.auto;

export function addBot(db: DB, s: LState, now: number) {
  const id = `bot${now.toString(36)}${Math.floor(Math.random() * 1e4)}`;
  s.managers[id] = newManager(botName(s), true, s.size, now);
  const used = new Set(Object.values(s.managers).map((m) => m.crest));
  s.managers[id].crest = crestChoices(db, s.pool).find((c) => !used.has(c));
  s.order.push(id);
}

export function setSize(s: LState, size: Size) {
  s.size = size;
  for (const id of playing(s)) {
    const m = s.managers[id];
    m.formation = DEFAULT_FORMATION[size];
    m.lineup = Array(squadSize(size)).fill(null);
  }
}

/* ---------------- Escalação ---------------- */
export const filled = (m: Manager) => m.lineup.filter(Boolean).length;
export const openSlots = (s: LState, id: string) => squadSize(s.size) - filled(s.managers[id]);

/** Vagas vazias onde o jogador rende pelo menos 90%. */
export function goodEmptySlots(s: LState, id: string, p: Player): number[] {
  const m = s.managers[id];
  return slotsOf(s.size, m.formation)
    .map((x, i) => (m.lineup[i] === null && fit(p, x) >= 0.9 ? i : -1))
    .filter((i) => i >= 0);
}

/** Vagas onde o arrematado pode ser colocado: as boas; se não houver, qualquer vaga vazia compatível com goleiro/linha. */
export function placeableSlots(s: LState, id: string, p: Player): number[] {
  const good = goodEmptySlots(s, id, p);
  if (good.length) return good;
  const m = s.managers[id];
  const sl = slotsOf(s.size, m.formation);
  const same = sl.map((x, i) => (m.lineup[i] === null && (x === 'GOL') === (p.pos === 'GOL') ? i : -1)).filter((i) => i >= 0);
  return same.length ? same : sl.map((_, i) => (m.lineup[i] === null ? i : -1)).filter((i) => i >= 0);
}

export function autoPlace(db: DB, s: LState, id: string, pids: string[]) {
  const m = s.managers[id];
  const sl = slotsOf(s.size, m.formation);
  const list = pids
    .map((x) => db.byId.get(x))
    .filter((p): p is Player => !!p)
    .sort((a, b) => (a.pos === 'GOL' ? -1 : b.pos === 'GOL' ? 1 : naturalSlots(a).length - naturalSlots(b).length));
  for (const p of list) {
    let best = -1,
      bf = -1;
    sl.forEach((x, i) => {
      if (m.lineup[i] !== null) return;
      const f = fit(p, x);
      if (f > bf) (bf = f), (best = i);
    });
    if (best >= 0) m.lineup[best] = p.id;
  }
}

export function setFormation(db: DB, s: LState, id: string, f: string) {
  const m = s.managers[id];
  if (!FORMATIONS[s.size][f]) return;
  const ps = m.lineup.filter(Boolean) as string[];
  m.formation = f;
  m.lineup = Array(squadSize(s.size)).fill(null);
  autoPlace(db, s, id, ps);
}

/** Troca dois de vaga (ou move para vaga vazia). Durante o leilão só se render bem no destino. */
export function swap(db: DB, s: LState, id: string, i: number, j: number): boolean {
  const m = s.managers[id];
  const sl = slotsOf(s.size, m.formation);
  if (i === j || i < 0 || j < 0 || i >= sl.length || j >= sl.length) return false;
  const a = m.lineup[i] ? db.byId.get(m.lineup[i]!) : undefined;
  const b = m.lineup[j] ? db.byId.get(m.lineup[j]!) : undefined;
  if (!a && !b) return false;
  if (a && (a.pos === 'GOL') !== (sl[j] === 'GOL')) return false;
  if (b && (b.pos === 'GOL') !== (sl[i] === 'GOL')) return false;
  if (s.phase === 'leilao' || s.phase === 'contagem') {
    if (a && fit(a, sl[j]) < 0.9) return false;
    if (b && fit(b, sl[i]) < 0.9) return false;
  }
  [m.lineup[i], m.lineup[j]] = [m.lineup[j], m.lineup[i]];
  return true;
}

export function rating(db: DB, s: LState, id: string): number {
  const m = s.managers[id];
  const sl = slotsOf(s.size, m.formation);
  let sum = 0,
    n = 0;
  m.lineup.forEach((pid, i) => {
    const p = pid ? db.byId.get(pid) : undefined;
    if (!p) return;
    sum += tanaIndex(p) * fit(p, sl[i]);
    n++;
  });
  return n ? Math.round((sum / n) * 10) / 10 : 0;
}

/* ---------------- Leilão ---------------- */
export function maxBid(s: LState, id: string) {
  return s.managers[id].budget - Math.max(0, openSlots(s, id) - 1);
}

export function canBid(db: DB, s: LState, id: string, amount: number): string | null {
  if (s.phase !== 'leilao' || !s.lot || s.placing) return 'Não há jogador em leilão agora.';
  const m = s.managers[id];
  if (!m) return 'Você não está jogando.';
  if (openSlots(s, id) <= 0) return 'Seu time está completo.';
  if (s.lot.passed.includes(id)) return 'Você passou neste jogador.';
  const p = db.byId.get(s.lot.id)!;
  if (!goodEmptySlots(s, id, p).length) return `Você não tem vaga livre onde ${p.name} renda bem.`;
  if (s.lot.leader === id) return 'Você já lidera.';
  if (!Number.isInteger(amount) || amount < 1) return 'Lance inválido.';
  if (amount <= s.lot.price) return 'O lance precisa ser maior que o atual.';
  if (amount > maxBid(s, id)) return `Seu limite é R$ ${maxBid(s, id)}: guarde R$ 1 por vaga vazia.`;
  return null;
}

export function placeBid(db: DB, s: LState, id: string, amount: number, now: number): boolean {
  if (canBid(db, s, id, amount)) return false;
  const lot = s.lot!;
  lot.price = amount;
  lot.leader = id;
  lot.deadline = Math.max(lot.deadline, now + BID_FLOOR);
  s.managers[id].lastAct = now;
  s.feed.unshift(`${s.managers[id].nick}: R$ ${amount} em ${db.byId.get(lot.id)!.name}.`);
  s.feed = s.feed.slice(0, 40);
  return true;
}

const eligible = (s: LState, id: string, p: Player) => openSlots(s, id) > 0 && goodEmptySlots(s, id, p).length > 0;

export function passLot(db: DB, s: LState, id: string, now: number) {
  if (!s.lot || s.lot.passed.includes(id) || s.lot.leader === id) return;
  s.lot.passed.push(id);
  s.managers[id].lastAct = now;
  const p = db.byId.get(s.lot.id)!;
  const still = playing(s).filter((x) => x !== s.lot!.leader && !s.lot!.passed.includes(x) && eligible(s, x, p) && (s.lot!.price + 1 <= maxBid(s, x)));
  if (!still.length) s.lot.deadline = Math.min(s.lot.deadline, now + 700);
}

/** Sorteia os lotes, equilibrados por posição. */
function drawLots(db: DB, s: LState, n: number): string[] {
  const pool = poolPlayers(db, s.pool);
  const rng = makeRng(`${s.seed}:${s.round}:lotes`);
  const total = Math.min(pool.length, n * lotsPerManager(s.size));
  const share: Record<Pos, number> = s.size === '5' ? { GOL: 1, DEF: 1.5, MEI: 2, ATA: 1.5 } : { GOL: 1.3, DEF: 4.4, MEI: 4.2, ATA: 3.1 };
  const sum = Object.values(share).reduce((a, b) => a + b, 0);
  const picked: Player[] = [];
  for (const g of ['GOL', 'DEF', 'MEI', 'ATA'] as Pos[]) {
    const want = Math.round((total * share[g]) / sum);
    const cand = pool.filter((p) => p.pos === g);
    const cut = Math.ceil(want * 0.6);
    picked.push(...[...shuffle(cand.slice(0, cut), rng), ...shuffle(cand.slice(cut), rng)].slice(0, want));
  }
  return shuffle(picked, rng).map((p) => p.id);
}

export function startCountdown(db: DB, s: LState, now: number) {
  s.round++;
  for (const id of playing(s)) {
    const m = s.managers[id];
    if (!FORMATIONS[s.size][m.formation]) m.formation = DEFAULT_FORMATION[s.size];
    Object.assign(m, { budget: BUDGET, spent: {}, lineup: Array(squadSize(s.size)).fill(null), postura: 'equilibrado', estilo: 'equilibrado', lastAct: now, ready: actsAsBot(m) });
  }
  s.lots = drawLots(db, s, playing(s).length);
  s.lotIdx = -1;
  s.lot = undefined;
  s.placing = undefined;
  s.champ = undefined;
  s.champion = undefined;
  s.phase = 'contagem';
  s.startAt = now + COUNTDOWN;
  s.feed = [`${s.lots.length} jogadores sorteados para o leilão. Boa sorte!`];
}

const allDone = (s: LState) => playing(s).every((id) => openSlots(s, id) <= 0);

export function nextLot(db: DB, s: LState, now: number) {
  s.lot = undefined;
  s.phase = 'leilao';
  while (!allDone(s)) {
    s.lotIdx++;
    if (s.lotIdx >= s.lots.length) break;
    const p = db.byId.get(s.lots[s.lotIdx]);
    if (p && playing(s).some((id) => eligible(s, id, p))) {
      s.lot = { id: p.id, price: 0, deadline: now + LOT_TIME, passed: [] };
      return;
    }
  }
  finishAuction(db, s, now);
}

function finishAuction(db: DB, s: LState, now: number) {
  const taken = new Set(playing(s).flatMap((id) => s.managers[id].lineup.filter(Boolean) as string[]));
  const left = [...s.lots.slice(s.lotIdx + 1), ...s.lots.slice(0, s.lotIdx + 1), ...poolPlayers(db, s.pool).map((p) => p.id)]
    .filter((x, i, a) => a.indexOf(x) === i && !taken.has(x))
    .map((x) => db.byId.get(x))
    .filter((p): p is Player => !!p);
  for (const id of playing(s)) {
    const m = s.managers[id];
    slotsOf(s.size, m.formation).forEach((slot, i) => {
      if (m.lineup[i]) return;
      let k = left.findIndex((p) => fit(p, slot) >= 0.9);
      if (k < 0) k = left.findIndex((p) => (p.pos === 'GOL') === (slot === 'GOL'));
      if (k < 0) k = 0;
      const p = left.splice(k, 1)[0];
      if (!p) return;
      m.lineup[i] = p.id;
      m.spent[p.id] = 0;
      s.feed.unshift(`${m.nick} completou o time com ${p.name}, de graça.`);
    });
  }
  s.lot = undefined;
  s.placing = undefined;
  s.phase = 'escalacao';
  s.startAt = now + LINEUP_TIME;
  for (const id of playing(s)) s.managers[id].ready = actsAsBot(s.managers[id]);
}

export function closeLot(db: DB, s: LState, now: number) {
  const lot = s.lot;
  if (!lot) return;
  const p = db.byId.get(lot.id)!;
  if (!lot.leader) {
    s.feed.unshift(`${p.name}: ninguém deu lance.`);
    return nextLot(db, s, now);
  }
  const m = s.managers[lot.leader];
  m.budget -= lot.price;
  m.spent[p.id] = lot.price;
  s.feed.unshift(`${p.name} é de ${m.nick} por R$ ${lot.price}.`);
  s.feed = s.feed.slice(0, 40);
  const opts = placeableSlots(s, lot.leader, p);
  if (actsAsBot(m) || opts.length <= 1) {
    placePlayer(db, s, lot.leader, opts[0] ?? -1, p.id);
    return nextLot(db, s, now);
  }
  s.placing = { who: lot.leader, player: p.id, deadline: now + PLACE_TIME };
}

export function placePlayer(db: DB, s: LState, who: string, slot: number, pid: string): boolean {
  const p = db.byId.get(pid);
  if (!p) return false;
  const sl = slotsOf(s.size, s.managers[who].formation);
  const opts = placeableSlots(s, who, p);
  const i = opts.includes(slot) ? slot : [...opts].sort((a, b) => fit(p, sl[b]) - fit(p, sl[a]))[0];
  if (i === undefined) return false;
  s.managers[who].lineup[i] = pid;
  return true;
}

export function confirmPlace(db: DB, s: LState, who: string, slot: number | null, now: number) {
  if (!s.placing || s.placing.who !== who) return;
  placePlayer(db, s, who, slot ?? -1, s.placing.player);
  s.placing = undefined;
  s.managers[who].lastAct = now;
  nextLot(db, s, now);
}

export function botValue(db: DB, s: LState, id: string, p: Player, rng: Rng) {
  const m = s.managers[id];
  const perSlot = m.budget / Math.max(1, openSlots(s, id));
  const q = (tanaIndex(p) - 60) / 39;
  const want = perSlot * (0.45 + q * 1.9) * (0.85 + rng() * 0.3);
  return Math.max(1, Math.min(maxBid(s, id), Math.round(want)));
}

export function botTick(db: DB, s: LState, now: number, rng: Rng): boolean {
  if (s.phase !== 'leilao' || !s.lot || s.placing) return false;
  const lot = s.lot;
  const left = lot.deadline - now;
  if (left > LOT_TIME - 1200) return false;
  const p = db.byId.get(lot.id)!;
  for (const id of shuffle(playing(s).filter((x) => actsAsBot(s.managers[x]) && lot.leader !== x && !lot.passed.includes(x)), rng)) {
    if (!eligible(s, id, p)) continue;
    const value = botValue(db, s, id, p, makeRng(`${s.seed}:${id}:${p.id}`));
    if (lot.price + 1 > value) {
      passLot(db, s, id, now);
      return true;
    }
    if (rng() > (left < 3500 ? 0.6 : 0.2)) continue;
    const step = Math.max(1, Math.round((value - lot.price) * (0.15 + rng() * 0.35)));
    if (placeBid(db, s, id, Math.min(value, lot.price + step), now)) return true;
  }
  return false;
}

/* ---------------- Partidas ---------------- */
const POST_FX: Record<Postura, [number, number]> = { ataque: [3, -3], equilibrado: [0, 0], defesa: [-3, 3], pressao: [6, -6] };

function lineupPlayers(db: DB, s: LState, id: string) {
  const m = s.managers[id];
  const sl = slotsOf(s.size, m.formation);
  const out: { p: Player; slot: Slot }[] = [];
  m.lineup.forEach((pid, i) => {
    const p = pid ? db.byId.get(pid) : undefined;
    if (p) out.push({ p, slot: sl[i] });
  });
  return out;
}

/** Quanto o estilo combina com o elenco: de -1 a +2. */
export function styleFit(db: DB, s: LState, id: string): number {
  const est = s.managers[id].estilo;
  const xs = lineupPlayers(db, s, id);
  if (est === 'equilibrado' || !xs.length) return 0;
  const avgH = xs.reduce((a, x) => a + (x.p.height ?? 178), 0) / xs.length;
  const share = (f: (x: { p: Player; slot: Slot }) => boolean) => xs.filter(f).length / xs.length;
  const q = (f: (x: { p: Player; slot: Slot }) => boolean) => {
    const sel = xs.filter(f);
    return sel.length ? sel.reduce((a, x) => a + tanaIndex(x.p), 0) / sel.length : 60;
  };
  const v: Record<Estilo, number> = {
    equilibrado: 0,
    toque: share((x) => ['MC', 'MEI', 'VOL', 'MEIO'].includes(x.slot)) * 6 - 1.2,
    contra: (q((x) => ['ATA', 'PE', 'PD', 'FRENTE'].includes(x.slot)) - 75) / 6,
    longa: (avgH - 181) / 2.5,
    pontas: share((x) => ['PE', 'PD', 'LE', 'LD'].includes(x.slot)) * 6 - 1,
    chute: (q((x) => ['MEI', 'MC', 'MEIO'].includes(x.slot)) - 74) / 6,
  };
  return Math.max(-1, Math.min(2, v[est]));
}

export function teamPower(db: DB, s: LState, id: string) {
  const xs = lineupPlayers(db, s, id);
  if (!xs.length) return { atk: 60, def: 60 };
  const val = (x: { p: Player; slot: Slot }) => tanaIndex(x.p) * fit(x.p, x.slot);
  const avg = (arr: typeof xs) => (arr.length ? arr.reduce((a, x) => a + val(x), 0) / arr.length : 55);
  const front = xs.filter((x) => !['GOL', 'ZAG', 'LD', 'LE', 'DEF'].includes(x.slot));
  const back = xs.filter((x) => ['GOL', 'ZAG', 'LD', 'LE', 'DEF', 'VOL'].includes(x.slot));
  let chem = 0;
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) if (xs[i].p.nationality === xs[j].p.nationality || xs[i].p.clubId === xs[j].p.clubId) chem++;
  const bonus = Math.min(3, chem * (xs.length <= 5 ? 0.5 : 0.12));
  const [pa, pd] = POST_FX[s.managers[id].postura];
  const sf = styleFit(db, s, id);
  return { atk: avg(front) + bonus + pa + sf, def: avg(back) + bonus + pd + sf * 0.5 };
}

function scorer(db: DB, s: LState, id: string, rng: Rng) {
  const xs = lineupPlayers(db, s, id);
  const w = (slot: Slot) => ({ ATA: 6, FRENTE: 6, PE: 4, PD: 4, MEI: 3.5, MC: 2, MEIO: 2.5, VOL: 1, ZAG: 0.8, LD: 0.8, LE: 0.8, DEF: 0.8, GOL: 0.02 })[slot];
  const tot = xs.reduce((a, x) => a + w(x.slot), 0);
  let r = rng() * tot;
  for (const x of xs) if ((r -= w(x.slot)) <= 0) return x.p.name;
  return xs[0]?.p.name ?? '?';
}

function playMinute(db: DB, s: LState, c: Champ, rng: Rng) {
  c.minute++;
  const k = s.size === '5' ? 1.7 : 1.35;
  for (const m of c.live!.matches) {
    const A = teamPower(db, s, m.a),
      B = teamPower(db, s, m.b);
    if (rng() < (k * Math.exp((A.atk - B.def) / 11)) / 90) m.ga++, m.events.push({ min: c.minute, team: 'a', scorer: scorer(db, s, m.a, rng) });
    if (rng() < (k * Math.exp((B.atk - A.def) / 11)) / 90) m.gb++, m.events.push({ min: c.minute, team: 'b', scorer: scorer(db, s, m.b, rng) });
  }
}

function penalties(db: DB, s: LState, m: Live, rng: Rng) {
  const ra = rating(db, s, m.a),
    rb = rating(db, s, m.b);
  let pa = 0,
    pb = 0;
  for (let i = 0; i < s.pens; i++) {
    if (rng() < 0.74 + (ra - rb) / 300) pa++;
    if (rng() < 0.74 + (rb - ra) / 300) pb++;
  }
  while (pa === pb) {
    if (rng() < 0.72) pa++;
    if (rng() < 0.72) pb++;
  }
  m.pens = [pa, pb];
  m.winner = pa > pb ? m.a : m.b;
}

/* ---------------- Campeonato ---------------- */
export function roundRobin(ids: string[], group = 0): [string, string, number][][] {
  const t = [...ids];
  if (t.length % 2) t.push('');
  const n = t.length,
    rounds: [string, string, number][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const games: [string, string, number][] = [];
    for (let i = 0; i < n / 2; i++) {
      const x = t[i],
        y = t[n - 1 - i];
      if (x && y) games.push(r % 2 ? [y, x, group] : [x, y, group]);
    }
    rounds.push(games);
    t.splice(1, 0, t.pop()!);
  }
  return rounds;
}

export function sortedTable(c: Champ, s: LState, group?: number) {
  const ids = group === undefined ? Object.keys(c.table) : c.groups[group];
  return ids
    .map((id) => [id, c.table[id]] as const)
    .sort(([ia, a], [ib, b]) => b.pts - a.pts || b.v - a.v || b.gp - b.gc - (a.gp - a.gc) || b.gp - a.gp || s.managers[ia].nick.localeCompare(s.managers[ib].nick));
}

export function startChamp(db: DB, s: LState, now: number) {
  const ids = shuffle(playing(s), makeRng(`${s.seed}:${s.round}:sorteio`));
  const table: Record<string, Row> = {};
  for (const id of ids) table[id] = { j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, pts: 0 };
  const groups = s.format === 'ambos' && ids.length >= 10 ? [ids.filter((_, i) => i % 2 === 0), ids.filter((_, i) => i % 2 === 1)] : [ids];
  const fixtures: [string, string, number][][] = [];
  if (s.format !== 'mm') {
    const ret = s.returno === 'sim' || (s.returno === 'auto' && ids.length <= 4);
    const per = groups.map((g, gi) => {
      const one = roundRobin(g, gi);
      return ret ? [...one, ...one.map((r) => r.map(([a, b, x]) => [b, a, x] as [string, string, number]))] : one;
    });
    const R = Math.max(...per.map((p) => p.length));
    for (let r = 0; r < R; r++) fixtures.push(per.flatMap((p) => p[r] ?? []));
  }
  s.champ = { stage: s.format === 'mm' ? 'mata' : 'liga', groups, fixtures, ri: 0, table, alive: s.format === 'mm' ? ids : [], minute: 0, history: [], nextAt: now + 3000 };
  s.phase = 'campeonato';
  s.feed.unshift('Começou o campeonato!');
}

function knockoutTitle(n: number) {
  return n <= 2 ? 'Final' : n <= 4 ? 'Semifinal' : n <= 8 ? 'Quartas de final' : n <= 16 ? 'Oitavas de final' : 'Mata-mata';
}

/** Chamado pelo anfitrião várias vezes por segundo. Devolve true se mudou algo. */
export function champTick(db: DB, s: LState, now: number): boolean {
  const c = s.champ;
  if (s.phase !== 'campeonato' || !c) return false;
  if (c.live) {
    const due = Math.min(90, Math.floor((now - c.live.startedAt) / MIN_MS));
    if (due <= c.minute) return false;
    while (c.minute < due) playMinute(db, s, c, makeRng(`${s.seed}:${s.round}:${c.history.length}:${c.minute}`));
    botLive(s);
    if (c.minute < 90) return true;
    const rng = makeRng(`${s.seed}:${s.round}:${c.history.length}:fim`);
    const { matches, title } = c.live;
    if (c.stage === 'liga') {
      for (const m of matches) {
        const A = c.table[m.a],
          B = c.table[m.b];
        A.j++, B.j++;
        A.gp += m.ga, A.gc += m.gb, B.gp += m.gb, B.gc += m.ga;
        if (m.ga > m.gb) A.v++, B.d++, (A.pts += 3);
        else if (m.ga < m.gb) B.v++, A.d++, (B.pts += 3);
        else A.e++, B.e++, A.pts++, B.pts++;
      }
      c.ri++;
    } else {
      for (const m of matches) {
        if (m.ga !== m.gb) m.winner = m.ga > m.gb ? m.a : m.b;
        else penalties(db, s, m, rng);
      }
      c.alive = [...matches.map((m) => m.winner!), ...c.alive.slice(matches.length * 2)];
    }
    c.history.unshift({ title, matches });
    c.live = undefined;
    c.minute = 0;
    c.nextAt = now + BREAK_MS;
    if (c.stage === 'liga' && c.ri >= c.fixtures.length) {
      if (s.format === 'pc') return finish(s, sortedTable(c, s)[0][0]);
      let alive: string[];
      if (c.groups.length === 2) {
        const g1 = sortedTable(c, s, 0).map(([i]) => i),
          g2 = sortedTable(c, s, 1).map(([i]) => i);
        alive = playing(s).length >= 14 ? [g1[0], g2[3], g2[1], g1[2], g2[0], g1[3], g1[1], g2[2]] : [g1[0], g2[1], g2[0], g1[1]];
      } else {
        const o = sortedTable(c, s).map(([i]) => i);
        alive = o.length >= 4 ? [o[0], o[3], o[1], o[2]] : o.slice(0, 2);
      }
      c.alive = alive;
      c.stage = 'mata';
      s.feed.unshift(`Classificados para o mata-mata: ${alive.map((id) => s.managers[id].nick).join(', ')}.`);
    } else if (c.stage === 'mata' && c.alive.length === 1) return finish(s, c.alive[0]);
    return true;
  }
  if (now < c.nextAt) return false;
  for (const id of playing(s)) if (actsAsBot(s.managers[id])) botTactics(db, s, id, makeRng(`${s.seed}:${id}:${c.history.length}`));
  if (c.stage === 'liga') {
    c.live = { title: `Rodada ${c.ri + 1} de ${c.fixtures.length}`, startedAt: now, matches: c.fixtures[c.ri].map(([a, b, g]) => ({ a, b, ga: 0, gb: 0, events: [], group: g })) };
  } else {
    let size = 1;
    while (size * 2 <= c.alive.length) size *= 2;
    const nGames = c.alive.length === size ? size / 2 : c.alive.length - size;
    const matches: Live[] = [];
    for (let i = 0; i < nGames; i++) matches.push({ a: c.alive[2 * i], b: c.alive[2 * i + 1], ga: 0, gb: 0, events: [] });
    c.live = { title: c.alive.length === size ? knockoutTitle(size) : 'Repescagem', startedAt: now, matches };
  }
  c.minute = 0;
  return true;
}

function botTactics(db: DB, s: LState, id: string, rng: Rng) {
  const m = s.managers[id];
  let best: Estilo = 'equilibrado',
    bv = -9;
  for (const e of Object.keys(ESTILO_LABEL) as Estilo[]) {
    m.estilo = e;
    const v = styleFit(db, s, id) + rng() * 0.3;
    if (v > bv) (bv = v), (best = e);
  }
  m.estilo = best;
  m.postura = 'equilibrado';
}

/** Bots mexem na postura conforme o placar. */
export function botLive(s: LState) {
  const c = s.champ;
  if (!c?.live) return;
  for (const m of c.live.matches)
    for (const [id, mine, other] of [
      [m.a, m.ga, m.gb],
      [m.b, m.gb, m.ga],
    ] as const) {
      const mg = s.managers[id];
      if (!mg || !actsAsBot(mg)) continue;
      mg.postura = c.minute > 70 && mine < other ? 'pressao' : c.minute > 75 && mine > other ? 'defesa' : mine < other ? 'ataque' : 'equilibrado';
    }
}

function finish(s: LState, id?: string) {
  s.phase = 'fim';
  s.champion = id;
  if (id) s.feed.unshift(`🏆 ${s.managers[id].nick} é o campeão!`);
  return true;
}

/* ---------------- Chat ---------------- */
const BAD = /\b(macac\w*|viad\w*|crioul\w*|nazi\w*|estupr\w*|pedof\w*|mat(ar|o) voc[eê])\b/gi;
/** Até 120 caracteres, sem link nem telefone; palavras de ódio ou crime viram asteriscos. */
export function cleanChat(t: string): string | null {
  let x = t.replace(/\s+/g, ' ').trim().slice(0, 120);
  if (!x) return null;
  if (/(https?:\/\/|www\.|\.(com|net|org|br|gg|io|me)\b)/i.test(x)) return null;
  if (/(\d[\s.()-]?){8,}/.test(x)) return null;
  x = x.replace(BAD, (w) => '*'.repeat(w.length));
  return x;
}
