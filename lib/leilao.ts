/**
 * Leilão TANA: motor do jogo (roda no aparelho do anfitrião, que é a fonte da verdade).
 * Cada técnico tem R$ 100. Jogadores vão a leilão um por um, com 10 s no relógio.
 * Fechados os elencos, um campeonato simulado decide o campeão.
 */
import type { DB } from './data';
import { tanaIndex } from './data';
import type { Player, Pos } from './types';
import { makeRng, shuffle, type Rng } from './rng';

export const BUDGET = 100;
export const BID_TIME = 10;
export const MATCH_MS = 9000; // duração da partida ao vivo (90 minutos)
export const BREAK_MS = 6000; // intervalo entre rodadas, para mexer na tática

export type PoolId = 'brasil' | 'europa' | 'lendas' | 'selecoes' | 'americas';
export type Format = 'pc' | 'mm' | 'ambos';
export type Postura = 'def' | 'eq' | 'ofe';
export type Formacao = '5' | '11';

export const FORMAT_LABEL: Record<Format, string> = { pc: 'Pontos corridos', mm: 'Mata-mata', ambos: 'Pontos corridos + mata-mata' };
export const POSTURA_LABEL: Record<Postura, string> = { def: 'Retranca', eq: 'Equilibrado', ofe: 'Pra cima' };

const EUROPE_LEAGUES = /Premier League|La Liga|Série A|Serie A|Bundesliga|Ligue 1|Eredivisie|Liga Portugal|Turco/;
const AMERICAS = new Set(['Brasil', 'Argentina', 'Estados Unidos', 'México', 'Colômbia', 'Chile', 'Uruguai', 'Canadá', 'Equador', 'Peru', 'Paraguai']);

export interface PoolInfo {
  id: PoolId;
  name: string;
  desc: string;
  tone: string; // classes do cartão
}

export const POOLS: PoolInfo[] = [
  { id: 'brasil', name: 'Brasileirão', desc: 'Os elencos atuais dos clubes brasileiros.', tone: 'from-[#0f8a43] to-[#0a5c2d] text-white' },
  { id: 'europa', name: 'Futebol Europeu', desc: 'Os craques em atividade nas grandes ligas da Europa.', tone: 'from-[#1d3fd8] to-[#0b1a7a] text-white' },
  { id: 'lendas', name: 'Os Maiores', desc: 'Lendas de todas as épocas, no auge.', tone: 'from-[#f3d27a] to-[#a8780f] text-[#1a1200]' },
  { id: 'selecoes', name: 'Seleções', desc: 'Os melhores jogadores de seleção em atividade.', tone: 'from-[#c8174f] to-[#7a0b2c] text-white' },
  { id: 'americas', name: 'Américas', desc: 'Quem joga no continente americano, do Brasil à MLS.', tone: 'from-[#0f8f8f] to-[#0a5555] text-white' },
];

export function poolPlayers(db: DB, id: PoolId): Player[] {
  const club = (p: Player) => (p.clubId ? db.clubById.get(p.clubId) : undefined);
  let list: Player[];
  if (id === 'lendas') list = db.famous.slice(0, 280);
  else if (id === 'selecoes') list = db.famous.filter((p) => p.active && p.national && (p.national.apps ?? 0) >= 5).slice(0, 320);
  else if (id === 'europa') list = db.famous.filter((p) => p.active && EUROPE_LEAGUES.test(club(p)?.league ?? '')).slice(0, 340);
  else if (id === 'brasil') {
    const here = db.famous.filter((p) => p.active && club(p)?.country === 'Brasil');
    // com elencos do Brasil suficientes, a liga é só de quem joga aqui; senão completa com brasileiros lá fora
    list = here.length >= 250 ? here.slice(0, 400) : db.famous.filter((p) => p.active && (club(p)?.country === 'Brasil' || p.nationality === 'Brasil'));
  }
  else list = db.famous.filter((p) => p.active && (AMERICAS.has(club(p)?.country ?? '') || (club(p)?.league ?? '').includes('Major League'))).slice(0, 400);
  return list;
}

/** Vagas por posição. Se faltar goleiro no banco, as vagas viram "qualquer posição". */
export function slotsFor(f: Formacao): Record<Pos, number> {
  return f === '5' ? { GOL: 1, DEF: 1, MEI: 2, ATA: 1 } : { GOL: 1, DEF: 4, MEI: 3, ATA: 3 };
}
export const squadSize = (f: Formacao) => (f === '5' ? 5 : 11);

export interface Manager {
  nick: string;
  bot: boolean;
  online: boolean;
  budget: number;
  squad: string[];
  spent: Record<string, number>;
  postura: Postura;
}

export interface Lot {
  id: string;
  price: number;
  leader?: string;
  deadline: number;
}

export interface Played {
  a: string;
  b: string;
  ga: number;
  gb: number;
  events: { min: number; team: 'a' | 'b'; scorer: string }[];
  pens?: [number, number];
  winner?: string; // definido no mata-mata
  label?: string;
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
  fixtures: [string, string][][]; // rodadas da fase de pontos corridos
  ri: number;
  table: Record<string, Row>;
  alive: string[]; // mata-mata: quem segue vivo, na ordem do chaveamento
  live?: { matches: Played[]; start: number; title: string };
  history: { title: string; matches: Played[] }[];
  nextAt: number;
}

export interface LState {
  phase: 'lobby' | 'leilao' | 'campeonato' | 'fim';
  host: string;
  pool: PoolId;
  formacao: Formacao;
  format: Format;
  max: number;
  public: boolean;
  managers: Record<string, Manager>;
  order: string[]; // ordem de entrada
  lots: string[];
  lotIdx: number;
  lot?: Lot;
  strict: boolean; // vagas por posição valem?
  feed: string[];
  champ?: Champ;
  champion?: string;
  seed: string;
  round: number;
}

export function blankState(host: string, nick: string, seed: string): LState {
  return {
    phase: 'lobby',
    host,
    pool: 'brasil',
    formacao: '5',
    format: 'ambos',
    max: 8,
    public: true,
    managers: { [host]: newManager(nick, false) },
    order: [host],
    lots: [],
    lotIdx: 0,
    strict: true,
    feed: [],
    seed,
    round: 0,
  };
}

export function newManager(nick: string, bot: boolean): Manager {
  return { nick, bot, online: true, budget: BUDGET, squad: [], spent: {}, postura: 'eq' };
}

const BOT_NAMES = ['Professor Pardal', 'Seu Madruga FC', 'Tio Patinhas', 'Zé Retranca', 'Dona Tática', 'Vovô Garrincha', 'Capitão Bola', 'Mister Prancheta', 'Doutor Esquema', 'Pé de Pano', 'Tia Zaga', 'Bigode Grosso', 'Mão de Alface', 'Chuteira Furada', 'Prof. Catenaccio'];
export function botName(s: LState) {
  const used = new Set(Object.values(s.managers).map((m) => m.nick));
  return BOT_NAMES.find((n) => !used.has(n)) ?? `Bot ${Object.keys(s.managers).length + 1}`;
}

export function playing(s: LState) {
  return s.order.filter((id) => s.managers[id]);
}

/* ---------------- Leilão ---------------- */

export function needs(db: DB, s: LState, id: string): Record<Pos, number> {
  const m = s.managers[id];
  const slots = { ...slotsFor(s.formacao) };
  for (const pid of m.squad) {
    const p = db.byId.get(pid);
    if (p && slots[p.pos] > 0) slots[p.pos]--;
  }
  return slots;
}

export function openSlots(s: LState, id: string) {
  return squadSize(s.formacao) - s.managers[id].squad.length;
}

/** Lance máximo: precisa sobrar R$ 1 para cada vaga que ainda falta depois desta. */
export function maxBid(s: LState, id: string) {
  const m = s.managers[id];
  return m.budget - Math.max(0, openSlots(s, id) - 1);
}

export function canBid(db: DB, s: LState, id: string, amount: number): string | null {
  if (s.phase !== 'leilao' || !s.lot) return 'Não há jogador em leilão.';
  const m = s.managers[id];
  if (!m) return 'Você não está jogando.';
  if (openSlots(s, id) <= 0) return 'Seu elenco está completo.';
  const p = db.byId.get(s.lot.id)!;
  if (s.strict && needs(db, s, id)[p.pos] <= 0) return `Você já tem todos os ${p.pos} de que precisa.`;
  if (s.lot.leader === id) return 'Você já está ganhando.';
  if (amount <= s.lot.price && s.lot.leader) return 'O lance precisa ser maior.';
  if (amount < 1) return 'Lance mínimo de R$ 1.';
  if (amount > maxBid(s, id)) return `Seu limite agora é R$ ${maxBid(s, id)} (precisa sobrar R$ 1 por vaga).`;
  return null;
}

export function placeBid(db: DB, s: LState, id: string, amount: number, now: number): boolean {
  if (canBid(db, s, id, amount)) return false;
  s.lot!.price = amount;
  s.lot!.leader = id;
  s.lot!.deadline = now + BID_TIME * 1000;
  return true;
}

function someoneCanTake(db: DB, s: LState, p: Player) {
  return playing(s).some((id) => openSlots(s, id) > 0 && (!s.strict || needs(db, s, id)[p.pos] > 0));
}

export function startAuction(db: DB, s: LState, now: number) {
  const pool = poolPlayers(db, s.pool);
  const ids = playing(s);
  const slots = slotsFor(s.formacao);
  const gols = pool.filter((p) => p.pos === 'GOL').length;
  s.strict = (Object.keys(slots) as Pos[]).every((k) => pool.filter((p) => p.pos === k).length >= slots[k] * ids.length * 1.2) && gols >= ids.length;
  const rng = makeRng(`${s.seed}:${s.round}`);
  // craques primeiro em blocos misturados, para o leilão ter emoção desde o início
  const top = shuffle(pool.slice(0, Math.ceil(pool.length / 2)), rng);
  const rest = shuffle(pool.slice(Math.ceil(pool.length / 2)), rng);
  const mixed: Player[] = [];
  while (top.length || rest.length) {
    if (top.length) mixed.push(top.shift()!, ...(top.length ? [top.shift()!] : []));
    if (rest.length) mixed.push(rest.shift()!);
  }
  s.lots = mixed.map((p) => p.id);
  s.lotIdx = -1;
  for (const id of ids) Object.assign(s.managers[id], { budget: BUDGET, squad: [], spent: {}, postura: 'eq' as Postura });
  s.phase = 'leilao';
  s.feed = [`Leilão começou: ${pool.length} jogadores no banco, ${squadSize(s.formacao)} vagas por técnico.`];
  s.champ = undefined;
  s.champion = undefined;
  nextLot(db, s, now);
}

function done(s: LState) {
  return playing(s).every((id) => openSlots(s, id) <= 0);
}

export function nextLot(db: DB, s: LState, now: number) {
  s.lot = undefined;
  while (!done(s)) {
    s.lotIdx++;
    if (s.lotIdx >= s.lots.length) break;
    const p = db.byId.get(s.lots[s.lotIdx]);
    if (p && someoneCanTake(db, s, p)) {
      s.lot = { id: p.id, price: 0, deadline: now + BID_TIME * 1000 };
      return;
    }
  }
  // fim do leilão: completa vagas vazias com quem sobrou, de graça
  const taken = new Set(playing(s).flatMap((id) => s.managers[id].squad));
  const left = s.lots.map((x) => db.byId.get(x)!).filter((p) => p && !taken.has(p.id));
  for (const id of playing(s)) {
    while (openSlots(s, id) > 0) {
      const need = needs(db, s, id);
      let i = s.strict ? left.findIndex((p) => need[p.pos] > 0) : 0;
      if (i < 0) i = 0;
      const p = left.splice(i, 1)[0];
      if (!p) break;
      s.managers[id].squad.push(p.id);
      s.managers[id].spent[p.id] = 0;
      s.feed.unshift(`${s.managers[id].nick} completou o elenco com ${p.name} (de graça).`);
    }
  }
  startChamp(db, s, now);
}

/** Fecha o lote atual (relógio zerou). */
export function closeLot(db: DB, s: LState, now: number) {
  const lot = s.lot;
  if (!lot) return;
  const p = db.byId.get(lot.id)!;
  if (lot.leader) {
    const m = s.managers[lot.leader];
    m.budget -= lot.price;
    m.squad.push(p.id);
    m.spent[p.id] = lot.price;
    s.feed.unshift(`${p.name} foi para ${m.nick} por R$ ${lot.price}.`);
  } else s.feed.unshift(`${p.name} não recebeu lance.`);
  s.feed = s.feed.slice(0, 30);
  nextLot(db, s, now);
}

/** Valor que um bot aceita pagar: depende do índice do jogador e do dinheiro por vaga. */
export function botValue(db: DB, s: LState, id: string, p: Player, rng: Rng) {
  const m = s.managers[id];
  const perSlot = m.budget / Math.max(1, openSlots(s, id));
  const q = (tanaIndex(p) - 60) / 39; // 0..1
  const want = perSlot * (0.45 + q * 1.9) * (0.85 + rng() * 0.3);
  return Math.max(1, Math.min(maxBid(s, id), Math.round(want)));
}

/** Uma chance de um bot dar lance (chamado pelo anfitrião algumas vezes por segundo). */
export function botTick(db: DB, s: LState, now: number, rng: Rng) {
  if (s.phase !== 'leilao' || !s.lot) return;
  const left = s.lot.deadline - now;
  if (left > BID_TIME * 1000 - 1200) return; // espera um pouco antes do primeiro lance
  const p = db.byId.get(s.lot.id)!;
  const bots = shuffle(playing(s).filter((id) => s.managers[id].bot && s.lot!.leader !== id), rng);
  for (const id of bots) {
    if (rng() > (left < 3500 ? 0.55 : 0.18)) continue;
    const value = botValue(db, s, id, p, makeRng(`${s.seed}:${id}:${p.id}`));
    const base = s.lot.leader ? s.lot.price : 0;
    if (base + 1 > value) continue;
    // longe do limite, o bot pula mais alto; perto, vai de 1 em 1
    const step = Math.max(1, Math.round((value - base) * (0.15 + rng() * 0.35)));
    const amount = Math.min(value, base + step);
    if (placeBid(db, s, id, amount, now)) {
      s.feed.unshift(`${s.managers[id].nick} deu R$ ${amount} em ${p.name}.`);
      s.feed = s.feed.slice(0, 30);
      return;
    }
  }
}

/* ---------------- Campeonato ---------------- */

export function teamPower(db: DB, s: LState, id: string) {
  const ps = s.managers[id].squad.map((x) => db.byId.get(x)).filter(Boolean) as Player[];
  if (!ps.length) return { atk: 60, def: 60, ovr: 60 };
  const idx = (p: Player) => tanaIndex(p);
  const avg = (arr: Player[]) => (arr.length ? arr.reduce((a, p) => a + idx(p), 0) / arr.length : 62);
  const ovr = avg(ps);
  let chem = 0;
  for (let i = 0; i < ps.length; i++)
    for (let j = i + 1; j < ps.length; j++) if (ps[i].nationality === ps[j].nationality || ps[i].clubId === ps[j].clubId) chem++;
  const bonus = Math.min(4, chem * (ps.length <= 5 ? 0.6 : 0.15));
  let atk = avg(ps.filter((p) => p.pos === 'ATA' || p.pos === 'MEI')) + bonus;
  let def = avg(ps.filter((p) => p.pos === 'DEF' || p.pos === 'GOL')) + bonus;
  if (!ps.some((p) => p.pos === 'GOL')) def -= 4; // sem goleiro de verdade
  const post = s.managers[id].postura;
  if (post === 'ofe') (atk += 4), (def -= 4);
  if (post === 'def') (atk -= 4), (def += 4);
  return { atk, def, ovr: Math.round(ovr + bonus) };
}

function poisson(lambda: number, rng: Rng) {
  const L = Math.exp(-lambda);
  let k = 0,
    p = 1;
  do {
    k++;
    p *= rng();
  } while (p > L && k < 12);
  return k - 1;
}

function scorer(db: DB, s: LState, id: string, rng: Rng) {
  const ps = s.managers[id].squad.map((x) => db.byId.get(x)).filter(Boolean) as Player[];
  const w = (p: Player) => ({ ATA: 6, MEI: 3, DEF: 1, GOL: 0.05 })[p.pos];
  const tot = ps.reduce((a, p) => a + w(p), 0);
  let r = rng() * tot;
  for (const p of ps) if ((r -= w(p)) <= 0) return p.name;
  return ps[0]?.name ?? '?';
}

export function playMatch(db: DB, s: LState, a: string, b: string, knockout: boolean, rng: Rng): Played {
  const A = teamPower(db, s, a),
    B = teamPower(db, s, b);
  const k = s.formacao === '5' ? 1.6 : 1.3;
  const la = k * Math.exp((A.atk - B.def) / 11);
  const lb = k * Math.exp((B.atk - A.def) / 11);
  const ga = poisson(la, rng),
    gb = poisson(lb, rng);
  const events: Played['events'] = [];
  for (let i = 0; i < ga; i++) events.push({ min: 1 + Math.floor(rng() * 90), team: 'a', scorer: scorer(db, s, a, rng) });
  for (let i = 0; i < gb; i++) events.push({ min: 1 + Math.floor(rng() * 90), team: 'b', scorer: scorer(db, s, b, rng) });
  events.sort((x, y) => x.min - y.min);
  const m: Played = { a, b, ga, gb, events };
  if (knockout) {
    if (ga !== gb) m.winner = ga > gb ? a : b;
    else {
      let pa = 0,
        pb = 0;
      for (let i = 0; i < 5; i++) {
        if (rng() < 0.75 + (A.ovr - B.ovr) / 200) pa++;
        if (rng() < 0.75 + (B.ovr - A.ovr) / 200) pb++;
      }
      while (pa === pb) {
        if (rng() < 0.75) pa++;
        if (rng() < 0.75) pb++;
      }
      m.pens = [pa, pb];
      m.winner = pa > pb ? a : b;
    }
  }
  return m;
}

/** Tabela de jogos em turno único (método do círculo). */
export function roundRobin(ids: string[]): [string, string][][] {
  const t = [...ids];
  if (t.length % 2) t.push('');
  const n = t.length,
    rounds: [string, string][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const games: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const x = t[i],
        y = t[n - 1 - i];
      if (x && y) games.push(r % 2 ? [y, x] : [x, y]);
    }
    rounds.push(games);
    t.splice(1, 0, t.pop()!);
  }
  return rounds;
}

export function sortedTable(c: Champ, s: LState) {
  return Object.entries(c.table).sort(
    ([ia, a], [ib, b]) => b.pts - a.pts || b.v - a.v || b.gp - b.gc - (a.gp - a.gc) || b.gp - a.gp || s.managers[ia].nick.localeCompare(s.managers[ib].nick),
  );
}

function startChamp(db: DB, s: LState, now: number) {
  const ids = playing(s);
  const table: Record<string, Row> = {};
  for (const id of ids) table[id] = { j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, pts: 0 };
  const rng = makeRng(`${s.seed}:${s.round}:sorteio`);
  s.phase = 'campeonato';
  s.lot = undefined;
  s.champ = {
    stage: s.format === 'mm' ? 'mata' : 'liga',
    fixtures: s.format === 'mm' ? [] : roundRobin(shuffle(ids, rng)),
    ri: 0,
    table,
    alive: s.format === 'mm' ? shuffle(ids, rng) : [],
    history: [],
    nextAt: now + BREAK_MS,
  };
  s.feed.unshift('Elencos fechados! Ajuste a postura do seu time antes da primeira rodada.');
}

function knockoutTitle(n: number) {
  return n <= 2 ? 'Final' : n <= 4 ? 'Semifinal' : n <= 8 ? 'Quartas de final' : n <= 16 ? 'Oitavas de final' : 'Mata-mata';
}

/** Avança o campeonato: começa a próxima rodada ao vivo ou fecha a que terminou. */
export function champTick(db: DB, s: LState, now: number) {
  const c = s.champ;
  if (s.phase !== 'campeonato' || !c || now < c.nextAt) return false;
  const rng = makeRng(`${s.seed}:${s.round}:${c.history.length}`);
  if (c.live) {
    // rodada terminou: aplica resultados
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
      const winners = matches.map((m) => m.winner!);
      const byes = c.alive.slice(matches.length * 2);
      c.alive = [...winners, ...byes];
    }
    c.history.unshift({ title, matches });
    c.live = undefined;
    c.nextAt = now + BREAK_MS;
    // terminou a fase?
    if (c.stage === 'liga' && c.ri >= c.fixtures.length) {
      const order = sortedTable(c, s).map(([id]) => id);
      if (s.format === 'pc' || order.length < 2) return finish(s, order[0]);
      const k = order.length >= 4 ? 4 : 2;
      const top = order.slice(0, k);
      c.alive = k === 4 ? [top[0], top[3], top[1], top[2]] : top; // 1º x 4º, 2º x 3º
      c.stage = 'mata';
      s.feed.unshift(`Fim dos pontos corridos. Classificados: ${top.map((id) => s.managers[id].nick).join(', ')}.`);
    } else if (c.stage === 'mata' && c.alive.length === 1) return finish(s, c.alive[0]);
    return true;
  }
  // começa uma rodada
  if (c.stage === 'liga') {
    const games = c.fixtures[c.ri];
    c.live = { title: `Rodada ${c.ri + 1} de ${c.fixtures.length}`, start: now, matches: games.map(([a, b]) => playMatch(db, s, a, b, false, rng)) };
  } else {
    // mata-mata: potência de 2; quem sobra passa direto (melhor campanha/sorteio)
    let size = 1;
    while (size * 2 <= c.alive.length) size *= 2;
    const nGames = c.alive.length === size ? size / 2 : c.alive.length - size;
    const pairs: [string, string][] = [];
    for (let i = 0; i < nGames; i++) pairs.push([c.alive[2 * i], c.alive[2 * i + 1]]);
    const title = c.alive.length === size ? knockoutTitle(size) : 'Repescagem';
    c.live = { title, start: now, matches: pairs.map(([a, b]) => ({ ...playMatch(db, s, a, b, true, rng), label: title })) };
  }
  c.nextAt = now + MATCH_MS + 800;
  return true;
}

function finish(s: LState, id?: string) {
  s.phase = 'fim';
  s.champion = id;
  if (id) s.feed.unshift(`🏆 ${s.managers[id].nick} é o campeão!`);
  return true;
}
