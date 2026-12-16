'use client';

import { useSyncExternalStore } from 'react';
import { todayKey } from './text';

export interface MatchRecord {
  game: string;
  score: number;
  correct: number;
  total: number;
  won: boolean;
  daily: boolean;
  at: number; // timestamp
  day: string; // AAAA-MM-DD
  ms?: number;
}

export interface Profile {
  id: string;
  nick: string;
  xp: number;
  history: MatchRecord[];
  best: Record<string, number>;
  daily: Record<string, Record<string, { score: number; won: boolean; tries: number }>>; // dia -> jogo -> resultado
  achievements: Record<string, number>; // id -> quando ganhou
  streak: { days: number; last: string };
  createdAt: number;
}

const KEY = 'tanafut_profile_v1';

function fresh(): Profile {
  const id = 'v_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  return { id, nick: '', xp: 0, history: [], best: {}, daily: {}, achievements: {}, streak: { days: 0, last: '' }, createdAt: Date.now() };
}

let current: Profile | null = null;
const listeners = new Set<() => void>();

function read(): Profile {
  if (current) return current;
  if (typeof window === 'undefined') return fresh();
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (p && p.id) {
      current = { ...fresh(), ...p };
      return current!;
    }
  } catch {}
  current = fresh();
  write(current);
  return current;
}

function write(p: Profile) {
  current = p;
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {}
  listeners.forEach((l) => l());
}

const SERVER = fresh();
export function useProfile(): Profile {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => {
        if (e.key === KEY) {
          current = null;
          cb();
        }
      };
      window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener('storage', onStorage);
      };
    },
    () => read(),
    () => SERVER,
  );
}

/** Garante que o componente só mostra dados do perfil depois de montar no navegador. */
const noopSubscribe = () => () => {};
export function useMounted() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

export function setNick(nick: string) {
  const clean = nick.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
  write({ ...read(), nick: clean });
}

export function displayName(p: Profile) {
  return p.nick || 'Visitante ' + p.id.slice(2, 6).toUpperCase();
}

export function levelOf(xp: number) {
  const level = Math.floor(Math.sqrt(xp / 120)) + 1;
  const curBase = (level - 1) ** 2 * 120;
  const next = level ** 2 * 120;
  return { level, progress: (xp - curBase) / (next - curBase), next, curBase };
}

export const LEVEL_NAMES = ['Peneira', 'Base', 'Reserva', 'Titular', 'Capitão', 'Craque', 'Ídolo', 'Lenda', 'Imortal'];
export function levelName(level: number) {
  return LEVEL_NAMES[Math.min(LEVEL_NAMES.length - 1, Math.floor((level - 1) / 2))];
}

export interface Achievement {
  id: string;
  name: string;
  desc: string;
  test: (p: Profile, last?: MatchRecord) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'estreia', name: 'Estreia', desc: 'Termine sua primeira partida.', test: (p) => p.history.length >= 1 },
  { id: 'vitoria', name: 'Primeira vitória', desc: 'Vença uma partida.', test: (p) => p.history.some((h) => h.won) },
  { id: 'dez', name: 'Rodagem', desc: 'Termine 10 partidas.', test: (p) => p.history.length >= 10 },
  { id: 'cinquenta', name: 'Veterano', desc: 'Termine 50 partidas.', test: (p) => p.history.length >= 50 },
  { id: 'perfeito', name: 'Jogo perfeito', desc: 'Acerte 100% em uma partida com 5 ou mais perguntas.', test: (_p, l) => !!l && l.total >= 5 && l.correct === l.total },
  { id: 'ecletico', name: 'Eclético', desc: 'Jogue 8 jogos diferentes.', test: (p) => new Set(p.history.map((h) => h.game)).size >= 8 },
  { id: 'completo', name: 'Fominha', desc: 'Jogue 16 jogos diferentes.', test: (p) => new Set(p.history.map((h) => h.game)).size >= 16 },
  { id: 'diario', name: 'Pontual', desc: 'Complete um Desafio do Dia.', test: (p) => p.history.some((h) => h.daily) },
  { id: 'sequencia3', name: 'Embalado', desc: 'Jogue o Desafio do Dia 3 dias seguidos.', test: (p) => p.streak.days >= 3 },
  { id: 'sequencia7', name: 'Semana cheia', desc: 'Jogue o Desafio do Dia 7 dias seguidos.', test: (p) => p.streak.days >= 7 },
  { id: 'nivel5', name: 'Capitão', desc: 'Chegue ao nível 5.', test: (p) => levelOf(p.xp).level >= 5 },
  { id: 'nivel10', name: 'Ídolo', desc: 'Chegue ao nível 10.', test: (p) => levelOf(p.xp).level >= 10 },
  { id: 'mil', name: 'Milhar', desc: 'Faça 1.000 pontos em uma partida.', test: (_p, l) => !!l && l.score >= 1000 },
  { id: 'social', name: 'Resenha', desc: 'Termine uma partida em sala multiplayer.', test: (p) => p.history.some((h) => h.game.startsWith('mp-')) },
];

function yesterday(day: string) {
  const d = new Date(day + 'T12:00:00');
  d.setDate(d.getDate() - 1);
  return todayKey(d);
}

export interface SaveOutcome {
  xpGained: number;
  newBest: boolean;
  newAchievements: Achievement[];
  levelUp: boolean;
}

export function saveMatch(rec: Omit<MatchRecord, 'at' | 'day'>): SaveOutcome {
  const p = structuredClone(read());
  const day = todayKey();
  const r: MatchRecord = { ...rec, at: Date.now(), day };
  const before = levelOf(p.xp).level;
  const xpGained = Math.max(5, Math.round(rec.score / 10) + (rec.won ? 25 : 0) + (rec.daily ? 30 : 0));
  p.xp += xpGained;
  p.history = [r, ...p.history].slice(0, 500);
  const newBest = rec.score > (p.best[rec.game] ?? -1);
  if (newBest) p.best[rec.game] = rec.score;
  if (rec.daily) {
    const d = (p.daily[day] ||= {});
    const prev = d[rec.game];
    d[rec.game] = { score: Math.max(prev?.score ?? 0, rec.score), won: (prev?.won ?? false) || rec.won, tries: (prev?.tries ?? 0) + 1 };
    if (p.streak.last !== day) {
      p.streak = { days: p.streak.last === yesterday(day) ? p.streak.days + 1 : 1, last: day };
    }
  }
  const newAchievements = ACHIEVEMENTS.filter((a) => !p.achievements[a.id] && a.test(p, r));
  newAchievements.forEach((a) => (p.achievements[a.id] = Date.now()));
  write(p);
  return { xpGained, newBest, newAchievements, levelUp: levelOf(p.xp).level > before };
}

export function dailyResult(p: Profile, game: string, day = todayKey()) {
  return p.daily[day]?.[game];
}

export function resetProfile() {
  write(fresh());
}

export function exportProfile(): string {
  return JSON.stringify(read());
}

export function importProfile(json: string): boolean {
  try {
    const p = JSON.parse(json);
    if (!p || !p.id || !Array.isArray(p.history)) return false;
    write({ ...fresh(), ...p });
    return true;
  } catch {
    return false;
  }
}

/** Ranking pessoal por período, a partir do histórico local. */
export function periodScores(p: Profile, period: 'dia' | 'semana' | 'mes' | 'geral') {
  const now = Date.now();
  const span = { dia: 864e5, semana: 7 * 864e5, mes: 30 * 864e5, geral: Infinity }[period];
  const list = p.history.filter((h) => (period === 'dia' ? h.day === todayKey() : now - h.at <= span));
  return { total: list.reduce((s, h) => s + h.score, 0), games: list.length, wins: list.filter((h) => h.won).length };
}
