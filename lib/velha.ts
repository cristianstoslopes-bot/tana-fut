/**
 * Jogo da Velha da bola (no estilo Tiki-Taka-Toe): grade 3×3 com condições nas linhas e colunas.
 * Regras e geração de grade ficam aqui para valer igual no modo local, contra o computador e online.
 */
import type { DB } from './data';
import { AWARD_GROUPS, allCriteria, hasAward, type Criterion } from './criteria';
import type { Club, Player } from './types';
import { type Rng, shuffle } from './rng';

export type VelhaCat = 'equipes' | 'paises' | 'premios' | 'ligas' | 'colegas' | 'coringa';
export type VelhaLiga = 'todas' | 'europa' | 'brasil' | 'inglaterra' | 'espanha' | 'italia' | 'alemanha' | 'franca';
export type Dificuldade = 'facil' | 'normal' | 'dificil';
export type Roubo = 'nao' | 'tres' | 'livre';

export interface VelhaOpts {
  dif: Dificuldade;
  liga: VelhaLiga;
  cats: VelhaCat[];
}

export const CAT_LABEL: Record<VelhaCat, string> = {
  equipes: 'Clubes',
  paises: 'Países',
  premios: 'Prêmios',
  ligas: 'Ligas',
  colegas: 'Colegas de time',
  coringa: 'Coringa (categorias únicas)',
};
export const DIF_LABEL: Record<Dificuldade, string> = { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' };
export const ROUBO_LABEL: Record<Roubo, string> = { nao: 'Proibido roubar', tres: '3 roubos por jogador', livre: 'Roubos ilimitados' };

export const LIGAS: { id: VelhaLiga; label: string; icon: string; desc: string }[] = [
  { id: 'todas', label: 'Futebol mundial', icon: '🌍', desc: 'Clubes e seleções de todo o mundo' },
  { id: 'europa', label: 'Liga Europeia', icon: '🇪🇺', desc: 'Os grandes clubes da Europa' },
  { id: 'brasil', label: 'Liga Brasileira', icon: '🇧🇷', desc: 'Clubes do Brasil' },
  { id: 'inglaterra', label: 'Liga Inglesa', icon: '🏴', desc: 'Clubes da Inglaterra' },
  { id: 'espanha', label: 'Liga Espanhola', icon: '🇪🇸', desc: 'Clubes da Espanha' },
  { id: 'italia', label: 'Liga Italiana', icon: '🇮🇹', desc: 'Clubes da Itália' },
  { id: 'alemanha', label: 'Liga Alemã', icon: '🇩🇪', desc: 'Clubes da Alemanha' },
  { id: 'franca', label: 'Liga Francesa', icon: '🇫🇷', desc: 'Clubes da França' },
];

/* ---------------- Ligas ---------------- */
export const LEAGUE_DEFS: { id: string; label: string; re: RegExp; country: string }[] = [
  { id: 'premier', label: 'Premier League', re: /^Premier League$|^EFL Championship$/, country: 'Reino Unido' },
  { id: 'laliga', label: 'La Liga', re: /^La Liga$|^Segunda Divisão Espanhola$/, country: 'Espanha' },
  { id: 'seriea', label: 'Série A italiana', re: /Italiano de Futebol - Série [AB]/, country: 'Itália' },
  { id: 'bundesliga', label: 'Bundesliga', re: /^(2\. Fußball-)?Bundesliga$/, country: 'Alemanha' },
  { id: 'ligue1', label: 'Ligue 1', re: /^Ligue [12]$/, country: 'França' },
  { id: 'brasileirao', label: 'Brasileirão', re: /^Campeonato Brasileiro/, country: 'Brasil' },
  { id: 'eredivisie', label: 'Eredivisie', re: /^Eredivisie$/, country: 'Países Baixos' },
  { id: 'portugal', label: 'Liga Portugal', re: /^Liga Portugal$/, country: 'Portugal' },
  { id: 'turquia', label: 'Liga Turca', re: /Turco/, country: 'Turquia' },
  { id: 'argentina', label: 'Liga Argentina', re: /Divisão da Argentina/, country: 'Argentina' },
  { id: 'mls', label: 'MLS', re: /Major League Soccer/, country: 'Estados Unidos' },
  { id: 'saudita', label: 'Liga Saudita', re: /Saudita/, country: 'Arábia Saudita' },
];
const LIGA_LEAGUE: Partial<Record<VelhaLiga, string>> = { brasil: 'brasileirao', inglaterra: 'premier', espanha: 'laliga', italia: 'seriea', alemanha: 'bundesliga', franca: 'ligue1' };
const EUROPE_LEAGUES = new Set(['premier', 'laliga', 'seriea', 'bundesliga', 'ligue1', 'eredivisie', 'portugal', 'turquia']);
const EUROPE_COUNTRIES = new Set(['Reino Unido', 'Inglaterra', 'Escócia', 'Espanha', 'Itália', 'Alemanha', 'França', 'Países Baixos', 'Portugal', 'Bélgica', 'Turquia', 'Grécia', 'Rússia', 'Ucrânia', 'Áustria', 'Suíça', 'Dinamarca', 'Suécia', 'Noruega', 'Croácia', 'Sérvia', 'Polônia', 'República Tcheca', 'Escócia']);

function leagueOf(c: Club | undefined): string | undefined {
  if (!c?.league) return undefined;
  return LEAGUE_DEFS.find((d) => d.re.test(c.league!))?.id;
}

/** O clube pertence à liga escolhida? */
export function clubInLiga(db: DB, clubId: string, liga: VelhaLiga): boolean {
  if (liga === 'todas') return true;
  const c = db.clubById.get(clubId);
  const lg = leagueOf(c);
  if (liga === 'europa') return (lg ? EUROPE_LEAGUES.has(lg) : false) || (!!c?.country && EUROPE_COUNTRIES.has(c.country));
  const want = LIGA_LEAGUE[liga]!;
  const def = LEAGUE_DEFS.find((d) => d.id === want)!;
  return lg === want || (!!c?.country && c.country === def.country);
}

/* ---------------- Condições extras ---------------- */
const nat = (p: Player) => p.national;
export const EXTRAS: { id: string; small: string; label: string; icon: string; test: (p: Player) => boolean }[] = [
  { id: 'caps100', small: 'Seleção:', label: '100+ jogos', icon: '💯', test: (p) => (nat(p)?.apps ?? 0) >= 100 },
  { id: 'gols30', small: 'Seleção:', label: '30+ gols', icon: '🥅', test: (p) => (nat(p)?.goals ?? 0) >= 30 },
  { id: 'alto', small: 'Altura', label: '1,85 m ou mais', icon: '📏', test: (p) => (p.height ?? 0) >= 185 },
  { id: 'baixo', small: 'Altura', label: 'até 1,72 m', icon: '📐', test: (p) => !!p.height && p.height <= 172 },
  { id: 'aposentado', small: 'Carreira', label: 'Aposentado', icon: '👴', test: (p) => !p.active },
  { id: 'ativo', small: 'Carreira', label: 'Em atividade', icon: '🏃', test: (p) => p.active },
  { id: 'rodado', small: 'Carreira', label: '6+ clubes', icon: '🧳', test: (p) => new Set(p.clubs.map((s) => s.clubId)).size >= 6 },
  { id: 'fiel', small: 'Carreira', label: 'Até 2 clubes', icon: '❤️', test: (p) => p.clubs.length > 0 && new Set(p.clubs.map((s) => s.clubId)).size <= 2 },
];
/** Pares de extras que não combinam (um exclui o outro). */
const EXTRA_CLASH = [
  ['aposentado', 'ativo'],
  ['alto', 'baixo'],
  ['rodado', 'fiel'],
];

/** Jogaram juntos no mesmo clube em anos que se cruzam. */
export function teammates(a: Player, b: Player): boolean {
  if (a.id === b.id) return false;
  for (const s of a.clubs)
    for (const t of b.clubs) {
      if (s.clubId !== t.clubId || !s.from || !t.from) continue;
      const sEnd = s.to ?? (a.active ? 2026 : s.from + 1),
        tEnd = t.to ?? (b.active ? 2026 : t.from + 1);
      if (s.from <= tEnd && t.from <= sEnd) return true;
    }
  return false;
}

/* ---------------- Todas as condições do jogo da velha ---------------- */
export type VCriterion = Criterion & { cat: VelhaCat; icon?: string; photoOf?: string };

const cacheAll = new WeakMap<DB, Map<string, VCriterion>>();

/** Todas as condições possíveis, por chave (serve também para recriar a grade recebida pela internet). */
export function velhaCriteria(db: DB): Map<string, VCriterion> {
  const hit = cacheAll.get(db);
  if (hit) return hit;
  const map = new Map<string, VCriterion>();
  for (const c of allCriteria(db, 1)) {
    const cat: VelhaCat = c.type === 'clube' ? 'equipes' : c.type === 'selecao' ? 'paises' : c.type === 'premio' ? 'premios' : 'coringa';
    map.set(c.key, { ...c, cat });
  }
  for (const d of LEAGUE_DEFS) {
    const clubs = new Set(db.clubs.filter((c) => leagueOf(c) === d.id).map((c) => c.id));
    if (!clubs.size) continue;
    map.set('liga:' + d.id, { key: 'liga:' + d.id, type: 'clube', cat: 'ligas', small: 'Jogou na', label: d.label, icon: '🏟️', test: (p) => p.clubs.some((s) => clubs.has(s.clubId)) });
  }
  for (const e of EXTRAS) map.set('extra:' + e.id, { key: 'extra:' + e.id, type: 'decada', cat: 'coringa', small: e.small, label: e.label, icon: e.icon, test: e.test });
  // colegas: os mais famosos com carreira completa (anos em todos os clubes)
  const stars = db.famous.filter((p) => p.clubs.length >= 2 && p.clubs.every((s) => s.from) && p.photo).slice(0, 60);
  for (const star of stars)
    map.set('colega:' + star.id, { key: 'colega:' + star.id, type: 'clube', cat: 'colegas', small: 'Jogou com', label: star.name, photoOf: star.id, test: (p) => teammates(p, star) });
  cacheAll.set(db, map);
  return map;
}

export const byKey = (db: DB, k: string) => velhaCriteria(db).get(k);

/* ---------------- Grade ---------------- */
const POOL_N: Record<Dificuldade, number> = { facil: 400, normal: 1500, dificil: 100000 };
const MIN_ANS: Record<Dificuldade, number> = { facil: 4, normal: 3, dificil: 2 };

/** Jogadores usados para garantir que cada casa tem resposta (o jogador pode responder qualquer um do banco). */
export function velhaPool(db: DB, o: VelhaOpts): Player[] {
  const base = db.famous.slice(0, POOL_N[o.dif]);
  if (o.liga === 'todas') return base;
  return base.filter((p) => p.clubs.some((s) => clubInLiga(db, s.clubId, o.liga)));
}

/* Conjunto de referência pré-calculado: cada condição vira um mapa de bits sobre o pool (contagem rápida). */
interface Prep {
  pool: Player[];
  list: VCriterion[];
  bits: Map<string, Uint32Array>;
  /** Soma da fama dos jogadores que cumprem a condição (clubes conhecidos primeiro). */
  fame: Map<string, number>;
}
const prepCache = new WeakMap<DB, Map<string, Prep>>();

function bitsOf(pool: Player[], test: (p: Player) => boolean) {
  const b = new Uint32Array(Math.ceil(pool.length / 32) || 1);
  pool.forEach((p, i) => {
    if (test(p)) b[i >> 5] |= 1 << (i & 31);
  });
  return b;
}
function popAnd(a: Uint32Array, b: Uint32Array) {
  let n = 0;
  for (let i = 0; i < a.length; i++) {
    let v = a[i] & b[i];
    v -= (v >>> 1) & 0x55555555;
    v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
    n += (((v + (v >>> 4)) & 0xf0f0f0f) * 0x1010101) >>> 24;
  }
  return n;
}
function pop(a: Uint32Array) {
  return popAnd(a, a);
}

function prep(db: DB, o: VelhaOpts): Prep {
  indexLeagues(db);
  const key = `${o.dif}|${o.liga}|${[...o.cats].sort().join(',')}`;
  let m = prepCache.get(db);
  if (!m) prepCache.set(db, (m = new Map()));
  const hit = m.get(key);
  if (hit) return hit;
  const pool = velhaPool(db, o);
  const cats = new Set<VelhaCat>([...o.cats, 'equipes']);
  const own = LIGA_LEAGUE[o.liga];
  const list: VCriterion[] = [];
  const bits = new Map<string, Uint32Array>();
  const fame = new Map<string, number>();
  for (const c of velhaCriteria(db).values()) {
    if (!cats.has(c.cat)) continue;
    if (c.key.startsWith('decada:')) continue; // décadas ficam de fora: confundem com idade
    if (c.cat === 'equipes' && !clubInLiga(db, c.key.slice(6), o.liga)) continue;
    if (c.cat === 'ligas' && own && c.key === 'liga:' + own) continue; // seria óbvio
    const b = bitsOf(pool, c.test);
    const n = pop(b);
    const need = c.cat === 'equipes' ? (o.dif === 'facil' ? 12 : 6) : o.dif === 'facil' ? 15 : 8;
    if (n >= need) {
      list.push(c);
      bits.set(c.key, b);
      if (c.cat === 'equipes') fame.set(c.key, pool.reduce((a, p, i) => (b[i >> 5] & (1 << (i & 31)) ? a + p.fame : a), 0));
    }
  }
  const out = { pool, list, bits, fame };
  m.set(key, out);
  return out;
}

const EXCL = (c: VCriterion) => (c.key.startsWith('selecao:') ? 'selecao' : c.key.startsWith('posicao:') ? 'posicao' : null);
function clash(a: VCriterion, b: VCriterion) {
  if (a.key === b.key) return true;
  const ea = EXCL(a);
  if (ea && ea === EXCL(b)) return true;
  if (a.key.startsWith('extra:') && b.key.startsWith('extra:')) {
    const x = a.key.slice(6),
      y = b.key.slice(6);
    if (EXTRA_CLASH.some(([m, n]) => (m === x && n === y) || (m === y && n === x))) return true;
  }
  // "jogou na Premier League" com um clube da própria Premier League seria casa óbvia
  const lg = (x: VCriterion, y: VCriterion) => x.key.startsWith('liga:') && y.key.startsWith('clube:') && clubLeague.get(y.key.slice(6)) === x.key.slice(5);
  if (lg(a, b) || lg(b, a)) return true;
  return false;
}
let clubLeague = new Map<string, string | undefined>();
function indexLeagues(db: DB) {
  if (clubLeague.size) return;
  clubLeague = new Map(db.clubs.map((c) => [c.id, leagueOf(c)]));
}

/** Gera grade válida: cada casa com respostas suficientes; pelo menos 2 clubes. */
export function makeVelhaGrid(db: DB, o: VelhaOpts, rng: Rng): { rows: VCriterion[]; cols: VCriterion[] } {
  const { pool, list, bits, fame } = prep(db, o);
  const min = MIN_ANS[o.dif];
  const cnt = (a: VCriterion, b: VCriterion) => popAnd(bits.get(a.key)!, bits.get(b.key)!);
  const clubsAll = list.filter((c) => c.cat === 'equipes').sort((a, b) => (fame.get(b.key) ?? 0) - (fame.get(a.key) ?? 0));
  // clubes com mais jogadores se cruzam mais; no difícil entram os menores também
  const clubs = clubsAll.slice(0, o.dif === 'dificil' ? 160 : o.dif === 'normal' ? 60 : 30);
  const others = list.filter((c) => c.cat !== 'equipes');
  const cats = [...new Set(others.map((c) => c.cat))];
  const CAP: Partial<Record<VelhaCat, number>> = { colegas: 1, ligas: 2, paises: 2, premios: 2, coringa: 2 };
  const pickOthers = (k: number) => {
    const out: VCriterion[] = [];
    const per: Partial<Record<VelhaCat, number>> = {};
    for (let tries = 0; out.length < k && tries < 40; tries++) {
      const open = cats.filter((c) => (per[c] ?? 0) < (CAP[c] ?? 2));
      if (!open.length) break;
      const cat = open[Math.floor(rng() * open.length)];
      const items = others.filter((c) => c.cat === cat && !out.includes(c));
      if (!items.length) continue;
      out.push(items[Math.floor(rng() * items.length)]);
      per[cat] = (per[cat] ?? 0) + 1;
    }
    return out;
  };
  for (let t = 0; t < 6000; t++) {
    // mistura: 2 a 4 clubes e o resto das outras categorias escolhidas (no máximo 1 "jogou com")
    const nClubs = others.length ? 2 + Math.floor(rng() * 3) : 6;
    const pick = [...shuffle(clubs, rng).slice(0, nClubs), ...pickOthers(6 - nClubs)];
    if (pick.length < 6) continue;
    const s = shuffle(pick, rng);
    const rows = s.slice(0, 3),
      cols = s.slice(3, 6);
    let ok = true;
    for (const r of rows) {
      for (const c of cols) {
        if (clash(r, c) || cnt(r, c) < min) {
          ok = false;
          break;
        }
      }
      if (!ok) break;
    }
    if (ok) return { rows, cols };
  }
  // reserva: clubes grandes x posições (sempre tem resposta)
  const pos = ['posicao:DEF', 'posicao:MEI', 'posicao:ATA'].map((k) => byKey(db, k)!).filter(Boolean);
  const big = clubsAll.slice(0, 3);
  void pool;
  return { rows: big, cols: pos };
}

/** Opções para o construtor de grade: condições que combinam com as já escolhidas. */
export function builderOffers(db: DB, o: VelhaOpts, chosenRows: VCriterion[], chosenCols: VCriterion[], axis: 'row' | 'col', rng: Rng, n = 4): VCriterion[] {
  const { list, bits, fame } = prep(db, o);
  const min = MIN_ANS[o.dif];
  const used = new Set([...chosenRows, ...chosenCols].map((c) => c.key));
  const opposite = axis === 'row' ? chosenCols : chosenRows;
  // a nova condição também precisa deixar espaço para as que ainda faltam: exige um pouco mais de respostas
  const known = new Set(
    list
      .filter((c) => c.cat === 'equipes')
      .sort((a, b) => (fame.get(b.key) ?? 0) - (fame.get(a.key) ?? 0))
      .slice(0, o.dif === 'dificil' ? 160 : o.dif === 'normal' ? 60 : 30)
      .map((c) => c.key),
  );
  const ok = shuffle(list, rng).filter((c) => c.cat !== 'equipes' || known.has(c.key)).filter((c) => !used.has(c.key) && opposite.every((x) => !clash(c, x) && popAnd(bits.get(c.key)!, bits.get(x.key)!) >= min + 1));
  const already = [...chosenRows, ...chosenCols];
  const hasColega = already.some((c) => c.cat === 'colegas');
  // garante pelo menos 2 clubes na grade: a 1ª coluna e a 1ª linha são sempre clubes
  if (already.length < 2) {
    const onlyClubs = ok.filter((c) => c.cat === 'equipes').slice(0, n);
    if (onlyClubs.length) return onlyClubs;
  }
  const out: VCriterion[] = [];
  const seenCat = new Set<VelhaCat>();
  // uma opção por categoria (clube primeiro), depois completa
  const clubFirst = [...ok.filter((c) => c.cat === 'equipes'), ...ok.filter((c) => c.cat !== 'equipes')];
  for (const c of clubFirst) {
    if (out.length >= n) break;
    if (seenCat.has(c.cat) || (c.cat === 'colegas' && hasColega)) continue;
    seenCat.add(c.cat);
    out.push(c);
  }
  for (const c of clubFirst) {
    if (out.length >= n) break;
    if (!out.includes(c) && !(c.cat === 'colegas' && hasColega)) out.push(c);
  }
  return shuffle(out, rng);
}

/* ---------------- Partida de dois jogadores ---------------- */
export interface Mark {
  who: 0 | 1;
  pid: string;
}
export interface VState {
  rows: string[];
  cols: string[];
  cells: (Mark | null)[];
  turn: 0 | 1;
  /** Roubos que cada um ainda tem (-1 = ilimitado). */
  steals: [number, number];
  /** susp[i]: jogadores que o jogador i NÃO pode usar (escolhidos pelo rival). */
  susp: [string[], string[]];
  names: [string, string];
  winner: 0 | 1 | 'velha' | null;
  line: number[] | null;
  msg: string;
  moves: number;
  /** Quem começa a próxima partida (alterna na revanche). */
  first: 0 | 1;
}

export const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function winLine(cells: (Mark | null)[]): number[] | null {
  return LINES.find((l) => l.every((k) => cells[k] && cells[k]!.who === cells[l[0]]!.who)) ?? null;
}

export function newVState(grid: { rows: Criterion[]; cols: Criterion[] }, names: [string, string], roubo: Roubo, first: 0 | 1 = 0): VState {
  const st = roubo === 'nao' ? 0 : roubo === 'tres' ? 3 : -1;
  return { rows: grid.rows.map((c) => c.key), cols: grid.cols.map((c) => c.key), cells: Array(9).fill(null), turn: first, steals: [st, st], susp: [[], []], names, winner: null, line: null, msg: `${names[first]} começa.`, moves: 0, first };
}

/** O que impede a jogada antes de responder (sem perder a vez). */
export function cellBlock(s: VState, who: 0 | 1, cell: number): string | null {
  if (s.winner !== null) return 'A partida acabou.';
  if (s.turn !== who) return 'Não é a sua vez.';
  const c = s.cells[cell];
  if (!c) return null;
  if (c.who === who) return 'Essa casa já é sua.';
  if (s.steals[who] === 0) return s.steals[0] === 0 && s.steals[1] === 0 ? 'Roubo desligado nesta partida.' : 'Você não tem mais roubos.';
  return null;
}

/**
 * Aplica uma resposta. Errou (ou jogador suspenso): perde a vez.
 * Devolve o texto do que aconteceu. Muda `s`.
 */
export function applyMove(db: DB, s: VState, who: 0 | 1, cell: number, pid: string): { ok: boolean; msg: string } {
  const block = cellBlock(s, who, cell);
  if (block) return { ok: false, msg: block };
  const p = db.byId.get(pid);
  const other: 0 | 1 = who ? 0 : 1;
  const r = byKey(db, s.rows[Math.floor(cell / 3)]),
    c = byKey(db, s.cols[cell % 3]);
  if (!p || !r || !c) return { ok: false, msg: 'Jogador não encontrado.' };
  const occupied = s.cells[cell];
  if (occupied && occupied.pid === pid) return { ok: false, msg: `Para roubar, diga um jogador diferente de ${p.name}.` };
  s.moves++;
  if (s.susp[who].includes(pid)) {
    s.turn = other;
    s.msg = `${p.name} está suspenso para ${s.names[who]}! Vez de ${s.names[other]}.`;
    return { ok: true, msg: s.msg };
  }
  if (!(r.test(p) && c.test(p))) {
    const fails = [r, c].filter((x) => !x.test(p)).map((x) => `${x.small.toLowerCase()} ${x.label}`);
    s.turn = other;
    s.msg = `${p.name} não cumpre ${fails.join(' e ')}. Vez de ${s.names[other]}.`;
    return { ok: true, msg: s.msg };
  }
  if (occupied && s.steals[who] > 0) s.steals[who]--;
  s.cells[cell] = { who, pid };
  const line = winLine(s.cells);
  if (line) {
    s.winner = who;
    s.line = line;
    s.msg = `${s.names[who]} fechou a linha com ${p.name} e venceu!`;
  } else if (s.cells.every(Boolean)) {
    s.winner = 'velha';
    s.msg = 'Deu velha: a grade encheu sem linha completa.';
  } else {
    s.turn = other;
    s.msg = `${occupied ? `${s.names[who]} roubou a casa com ${p.name}!` : `${p.name} vale para ${s.names[who]}.`} Vez de ${s.names[other]}.`;
  }
  return { ok: true, msg: s.msg };
}

export function passTurn(s: VState, who: 0 | 1) {
  if (s.winner !== null || s.turn !== who) return;
  s.turn = who ? 0 : 1;
  s.msg = `${s.names[who]} passou a vez. Vez de ${s.names[s.turn]}.`;
}

export function giveUp(s: VState, who: 0 | 1) {
  if (s.winner !== null) return;
  s.winner = who ? 0 : 1;
  s.msg = `${s.names[who]} desistiu. ${s.names[s.winner]} venceu!`;
}

/* ---------------- Computador ---------------- */
const AI_HIT: Record<Dificuldade, number> = { facil: 0.55, normal: 0.72, dificil: 0.88 };

/** Jogada do computador: casa (vencer > bloquear > centro > cantos) e resposta (às vezes erra). */
export function aiMove(db: DB, s: VState, o: VelhaOpts, rng: Rng): { cell: number; pid: string } | null {
  const me = s.turn,
    them: 0 | 1 = me ? 0 : 1;
  const canSteal = s.steals[me] !== 0;
  const pool = velhaPool(db, { ...o, dif: o.dif === 'dificil' ? 'normal' : o.dif });
  const targets = s.cells.map((c, i) => ({ c, i })).filter(({ c }) => !c || (canSteal && c.who === them));
  if (!targets.length) return null;
  const wouldWin = (who: 0 | 1, i: number) => {
    const t = s.cells.slice();
    t[i] = { who, pid: '' };
    return !!winLine(t);
  };
  const score = ({ c, i }: { c: Mark | null; i: number }) => {
    let v = rng() * 0.5;
    if (wouldWin(me, i)) v += 100;
    if (!c && wouldWin(them, i)) v += 50; // bloquear casa vazia
    if (c && c.who === them) {
      // roubar só quando vale muito (desfaz linha quase pronta ou fecha a minha)
      const t = s.cells.slice();
      t[i] = null;
      const threat = LINES.filter((l) => l.includes(i) && l.filter((k) => t[k]?.who === them).length >= 2).length;
      v += threat ? 40 : -20;
    }
    if (i === 4) v += 6;
    if ([0, 2, 6, 8].includes(i)) v += 3;
    return v;
  };
  const best = targets.sort((a, b) => score(b) - score(a))[0];
  const r = byKey(db, s.rows[Math.floor(best.i / 3)])!,
    c = byKey(db, s.cols[best.i % 3])!;
  const blocked = new Set([...s.susp[me], ...(best.c ? [best.c.pid] : [])]);
  const right = pool.filter((p) => !blocked.has(p.id) && r.test(p) && c.test(p));
  if (right.length && rng() < AI_HIT[o.dif]) return { cell: best.i, pid: right[Math.floor(rng() * Math.min(right.length, 25))].id };
  // erro plausível: alguém que cumpre só uma das condições
  const half = pool.filter((p) => r.test(p) !== c.test(p));
  const wrong = half.length ? half : pool;
  return { cell: best.i, pid: wrong[Math.floor(rng() * Math.min(wrong.length, 60))].id };
}

/** Suspensões do computador: 3 jogadores que servem em várias casas da grade. */
export function aiSuspensions(db: DB, rows: string[], cols: string[], o: VelhaOpts): string[] {
  const pool = velhaPool(db, o);
  const rs = rows.map((k) => byKey(db, k)!),
    cs = cols.map((k) => byKey(db, k)!);
  return pool
    .map((p) => ({ p, n: rs.reduce((a, r) => a + cs.filter((c) => r.test(p) && c.test(p)).length, 0) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || b.p.fame - a.p.fame)
    .slice(0, 3)
    .map((x) => x.p.id);
}

/* ---------------- Múltipla escolha ---------------- */
/** 4 opções para uma casa: 1 certa e 3 erradas (que cumprem no máximo uma das condições). */
export function choicesFor(db: DB, r: Criterion, c: Criterion, o: VelhaOpts, rng: Rng, exclude: string[] = []): Player[] {
  const pool = velhaPool(db, { ...o, dif: o.dif === 'dificil' ? 'normal' : o.dif });
  const ex = new Set(exclude);
  const right = pool.filter((p) => !ex.has(p.id) && r.test(p) && c.test(p));
  const fallbackRight = db.famous.filter((p) => !ex.has(p.id) && r.test(p) && c.test(p));
  const ok = (right.length ? right : fallbackRight).slice(0, 30);
  if (!ok.length) return [];
  const good = ok[Math.floor(rng() * ok.length)];
  // erradas conhecidas: cumprem só uma das duas condições (pegadinha), entre os mais famosos
  const near = shuffle(pool.filter((p) => p.id !== good.id && r.test(p) !== c.test(p)).slice(0, 80), rng).slice(0, 3);
  const extra = near.length < 3 ? shuffle(pool.filter((p) => !(r.test(p) && c.test(p)) && !near.includes(p)).slice(0, 80), rng).slice(0, 3 - near.length) : [];
  return shuffle([good, ...near, ...extra], rng);
}

export function awardIcon(key: string) {
  const id = key.slice('premio:'.length);
  return id === 'ballon' ? '🥇' : id === 'bota' ? '👟' : id === 'golden-boy' ? '🌟' : id === 'fifabest' ? '🌍' : '🏆';
}
export { AWARD_GROUPS, hasAward };
