'use client';

import { useEffect, useState } from 'react';
import type { Club, Dataset, Player, Pos } from './types';
import { norm } from './text';

export const POS_LABEL: Record<Pos, string> = { GOL: 'Goleiro', DEF: 'Defensor', MEI: 'Meio-campista', ATA: 'Atacante' };
export const POS_ORDER: Pos[] = ['GOL', 'DEF', 'MEI', 'ATA'];

export interface DB {
  players: Player[];
  clubs: Club[];
  byId: Map<string, Player>;
  clubById: Map<string, Club>;
  /** Jogadores mais conhecidos primeiro (fama = artigos na Wikipédia). */
  famous: Player[];
  generatedAt: string;
  source: string;
}

const OVERRIDES_KEY = 'tanafut_admin_overrides_v1';

export interface Overrides {
  players: Record<string, Partial<Player>>;
  hidden: string[];
  added: Player[];
}

export function loadOverrides(): Overrides {
  try {
    const o = JSON.parse(localStorage.getItem(OVERRIDES_KEY) || 'null');
    if (o && typeof o === 'object') return { players: o.players || {}, hidden: o.hidden || [], added: o.added || [] };
  } catch {}
  return { players: {}, hidden: [], added: [] };
}

export function saveOverrides(o: Overrides) {
  try {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(o));
  } catch {}
  cache = null;
  promise = null;
}

let cache: DB | null = null;
/** Cores por clube, preenchidas ao carregar o banco (usadas pela camisa desenhada). */
const colorMap = new Map<string, string[]>();
export function clubColors(id?: string): string[] | undefined {
  return id ? colorMap.get(id) : undefined;
}
let promise: Promise<DB> | null = null;

function build(ds: Dataset): DB {
  let players = ds.players;
  if (typeof window !== 'undefined') {
    const o = loadOverrides();
    const hidden = new Set(o.hidden);
    players = [...players, ...o.added]
      .filter((p) => !hidden.has(p.id))
      .map((p) => (o.players[p.id] ? { ...p, ...o.players[p.id] } : p));
  }
  const byId = new Map(players.map((p) => [p.id, p]));
  const clubById = new Map(ds.clubs.map((c) => [c.id, c]));
  for (const c of ds.clubs) if (c.colors) colorMap.set(c.id, c.colors);
  const famous = [...players].sort((a, b) => b.fame - a.fame);
  return { players, clubs: ds.clubs, byId, clubById, famous, generatedAt: ds.generatedAt, source: ds.source };
}

export function loadDB(): Promise<DB> {
  if (cache) return Promise.resolve(cache);
  if (!promise) {
    promise = fetch('/data/players.json', { cache: 'force-cache' })
      .then((r) => {
        if (!r.ok) throw new Error('Falha ao carregar dados');
        return r.json() as Promise<Dataset>;
      })
      .then((ds) => (cache = build(ds)))
      .catch((e) => {
        promise = null;
        throw e;
      });
  }
  return promise;
}

export function useDB(): { db: DB | null; error: string | null } {
  const [db, setDb] = useState<DB | null>(cache);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (!cache)
      loadDB()
        .then((d) => alive && setDb(d))
        .catch((e) => alive && setError(String(e.message || e)));
    return () => {
      alive = false;
    };
  }, []);
  return { db, error };
}

/* ---------- Busca ---------- */
const keyCache = new WeakMap<Player, string[]>();
function keys(p: Player): string[] {
  let k = keyCache.get(p);
  if (!k) {
    k = [...new Set([p.name, p.fullName ?? '', ...p.aliases].map(norm).filter(Boolean))];
    keyCache.set(p, k);
  }
  return k;
}

function scoreKeys(ks: string[], q: string) {
  let best = 0;
  for (const k of ks) {
    if (k === q) best = Math.max(best, 100);
    else if (k.startsWith(q)) best = Math.max(best, 75);
    else if (k.split(' ').some((w) => w.startsWith(q))) best = Math.max(best, 60);
    else if (q.length >= 3 && k.includes(q)) best = Math.max(best, 40);
  }
  return best;
}

export function searchPlayers(db: DB, q: string, limit = 8, pool?: Player[]): Player[] {
  const nq = norm(q);
  if (nq.length < 2) return [];
  const out: { p: Player; s: number }[] = [];
  for (const p of pool ?? db.players) {
    const s = scoreKeys(keys(p), nq);
    if (s) out.push({ p, s });
  }
  out.sort((a, b) => b.s - a.s || b.p.fame - a.p.fame);
  return out.slice(0, limit).map((x) => x.p);
}

/** Resolve um texto digitado para um jogador único (nome exato, apelido ou sugestão única). */
export function resolvePlayer(db: DB, q: string): Player | null {
  const nq = norm(q);
  if (!nq) return null;
  const exact = db.players.filter((p) => keys(p).includes(nq));
  if (exact.length >= 1) return exact.sort((a, b) => b.fame - a.fame)[0];
  const f = searchPlayers(db, q, 3).filter((p) => scoreKeys(keys(p), nq) >= 60);
  return f.length === 1 ? f[0] : null;
}

export function filterPlayers(db: DB, opts: { q?: string; pos?: string; nat?: string; club?: string; region?: string }) {
  const nq = norm(opts.q ?? '');
  return db.famous.filter((p) => {
    if (opts.pos && opts.pos !== 'TODOS' && p.pos !== opts.pos) return false;
    if (opts.nat && p.nationality !== opts.nat) return false;
    if (opts.region && opts.region !== 'TODOS' && p.region !== opts.region) return false;
    if (opts.club && !p.clubs.some((c) => c.clubId === opts.club)) return false;
    if (!nq) return true;
    return (
      scoreKeys(keys(p), nq) > 0 ||
      p.clubs.some((c) => norm(c.club).includes(nq)) ||
      norm(p.nationality).includes(nq)
    );
  });
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

export function clubNames(p: Player): string[] {
  return [...new Set(p.clubs.map((c) => c.club))];
}

export function birthYear(p: Player): number | undefined {
  return p.birth ? Number(p.birth.slice(0, 4)) : undefined;
}

/** Índice TANA: 60–99, baseado em fama (artigos na Wikipédia) e prêmios. É um índice de jogo, não uma nota oficial. */
export function tanaIndex(p: Player): number {
  const f = Math.log(Math.max(10, p.fame));
  const fMin = Math.log(45),
    fMax = Math.log(330);
  const base = 60 + ((f - fMin) / (fMax - fMin)) * 34;
  const bonus = Math.min(5, p.awards.length * 0.6);
  return Math.max(60, Math.min(99, Math.round(base + bonus)));
}
