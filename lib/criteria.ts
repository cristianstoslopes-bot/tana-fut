import type { DB } from './data';
import { POS_LABEL, POS_ORDER } from './data';
import type { Player } from './types';
import { type Rng, shuffle } from './rng';

export interface Criterion {
  key: string;
  type: 'clube' | 'selecao' | 'posicao' | 'premio' | 'decada';
  small: string;
  label: string;
  test: (p: Player) => boolean;
}

export const AWARD_GROUPS: { id: string; label: string; re: RegExp }[] = [
  { id: 'ballon', label: 'Bola de Ouro', re: /^(FIFA )?Ballon d'Or$|^Bola de Ouro$/i },
  { id: 'fifabest', label: 'Melhor do mundo FIFA', re: /Melhor jogador do mundo pela FIFA|The Best FIFA/i },
  { id: 'golden-boy', label: 'Golden Boy', re: /Golden Boy/i },
  { id: 'bota', label: 'Bota de Ouro', re: /Bota de ouro/i },
  { id: 'uefa-time', label: 'Time do Ano UEFA', re: /Time do Ano da UEFA/i },
  { id: 'fifpro', label: 'Seleção FIFPro', re: /FIFPro/i },
  { id: 'bravo', label: 'Troféu Bravo', re: /Troféu Bravo/i },
];

export function hasAward(p: Player, id: string) {
  const g = AWARD_GROUPS.find((a) => a.id === id);
  return !!g && p.awards.some((a) => g.re.test(a));
}

export function awardLabels(p: Player): string[] {
  return AWARD_GROUPS.filter((g) => p.awards.some((a) => g.re.test(a))).map((g) => g.label);
}

const cache = new WeakMap<DB, Criterion[]>();
const knownCache = new WeakMap<DB, Player[]>();
const easyCache = new WeakMap<DB, Criterion[]>();

/** Jogadores bem conhecidos (os mais famosos do banco): base dos jogos no modo fácil. */
export function known(db: DB, n = 400): Player[] {
  let k = knownCache.get(db);
  if (!k) {
    k = db.famous.slice(0, 400);
    knownCache.set(db, k);
  }
  return k.slice(0, n);
}

/** Condições fáceis: clubes grandes, seleções comuns, posição e década que muitos jogadores conhecidos cumprem. */
export function easyCriteria(db: DB): Criterion[] {
  let e = easyCache.get(db);
  if (!e) {
    const top = known(db);
    e = allCriteria(db, 10).filter((c) => {
      const k = top.filter(c.test).length;
      return c.type === 'premio' ? c.key === 'premio:ballon' && k >= 15 : k >= 15;
    });
    easyCache.set(db, e);
  }
  return e;
}

/** Todas as condições com pelo menos `min` jogadores no banco. */
export function allCriteria(db: DB, min = 6): Criterion[] {
  const c = cache.get(db);
  if (c) return c.filter((x) => (x as Criterion & { n: number }).n >= min);
  const out: (Criterion & { n: number })[] = [];
  const clubCount = new Map<string, { name: string; n: number }>();
  for (const p of db.players)
    for (const id of new Set(p.clubs.map((s) => s.clubId))) {
      const name = p.clubs.find((s) => s.clubId === id)!.club;
      const e = clubCount.get(id) || { name, n: 0 };
      e.n++;
      clubCount.set(id, e);
    }
  for (const [id, { name, n }] of clubCount)
    if (n >= 8) out.push({ key: 'clube:' + id, type: 'clube', small: 'Jogou no', label: name, n, test: (p) => p.clubs.some((s) => s.clubId === id) });
  const nat = new Map<string, number>();
  for (const p of db.players) nat.set(p.nationality, (nat.get(p.nationality) || 0) + 1);
  for (const [v, n] of nat) if (n >= 8) out.push({ key: 'selecao:' + v, type: 'selecao', small: 'Seleção', label: v, n, test: (p) => p.nationality === v });
  for (const v of POS_ORDER) out.push({ key: 'posicao:' + v, type: 'posicao', small: 'Posição', label: POS_LABEL[v], n: 999, test: (p) => p.pos === v });
  for (const g of AWARD_GROUPS) {
    const n = db.players.filter((p) => hasAward(p, g.id)).length;
    if (n >= 6) out.push({ key: 'premio:' + g.id, type: 'premio', small: 'Ganhou', label: g.label, n, test: (p) => hasAward(p, g.id) });
  }
  for (let d = 1950; d <= 2000; d += 10) {
    const t = (p: Player) => !!p.birth && Math.floor(Number(p.birth.slice(0, 4)) / 10) * 10 === d;
    const n = db.players.filter(t).length;
    if (n >= 8) out.push({ key: 'decada:' + d, type: 'decada', small: 'Nascido nos anos', label: String(d).slice(2) + '', n, test: t });
  }
  out.forEach((o) => {
    if (o.type === 'decada') o.label = `${o.label === '00' ? '2000' : o.label}`;
  });
  cache.set(db, out);
  return out.filter((x) => x.n >= min);
}

/** Tipos que se excluem entre si (um jogador só tem uma seleção, uma posição, uma década). */
const EXCLUSIVE = new Set(['selecao', 'posicao', 'decada']);

export function candidates(db: DB, a: Criterion, b: Criterion, used?: Set<string>) {
  return db.players.filter((p) => (!used || !used.has(p.id)) && a.test(p) && b.test(p));
}

/** Gera grade 3x3 válida (cada casa com pelo menos `min` respostas). */
export function makeGrid(db: DB, rng: Rng, min = 3): { rows: Criterion[]; cols: Criterion[] } {
  const pool = easyCriteria(db).filter((c) => c.type !== 'decada');
  const top = known(db);
  for (let t = 0; t < 3000; t++) {
    const s = shuffle(pool, rng);
    const picked: Criterion[] = [];
    for (const c of s) {
      if (picked.some((p) => p.key === c.key)) continue;
      picked.push(c);
      if (picked.length === 6) break;
    }
    const rows = picked.slice(0, 3),
      cols = picked.slice(3);
    let ok = true;
    for (const ty of EXCLUSIVE) if (rows.some((r) => r.type === ty) && cols.some((c) => c.type === ty)) ok = false;
    if (rows.filter((r) => r.type === 'clube').length + cols.filter((c) => c.type === 'clube').length < 2) ok = false;
    for (const r of rows) for (const c of cols) if (ok && top.filter((p) => r.test(p) && c.test(p)).length < min) ok = false;
    if (ok) return { rows, cols };
  }
  const byKey = (k: string) => pool.find((c) => c.key === k) || pool[0];
  const nat = pool.find((c) => c.key === 'selecao:Brasil') || pool[0];
  const clubs = pool.filter((c) => c.type === 'clube').slice(0, 2);
  return { rows: [nat, ...clubs], cols: [byKey('posicao:DEF'), byKey('posicao:MEI'), byKey('posicao:ATA')] };
}

export function rarityPoints(p: Player, pool: Player[]) {
  if (!pool.length) return 0;
  const sorted = [...pool].sort((a, b) => b.fame - a.fame);
  const idx = sorted.findIndex((x) => x.id === p.id);
  const pct = idx / Math.max(1, sorted.length - 1);
  return Math.round(30 + pct * 70);
}
