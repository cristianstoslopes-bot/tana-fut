'use client';

/**
 * Integração opcional com Supabase (ranking global, denúncias e salas online).
 * Ative definindo NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY e rodando supabase/schema.sql.
 * Sem essas variáveis, tudo funciona localmente e as telas avisam o que falta.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  if (!URL || !KEY) return null;
  if (!client) client = createClient(URL, KEY, { auth: { persistSession: false }, realtime: { params: { eventsPerSecond: 20 } } });
  return client;
}
export const remoteEnabled = () => !!(URL && KEY);

export interface ScoreRow {
  player_id: string;
  nick: string;
  game: string;
  score: number;
  daily: boolean;
  day: string;
  created_at?: string;
}

export async function submitScore(row: ScoreRow) {
  const s = supabase();
  if (!s || !row.nick) return { ok: false, reason: s ? 'Defina um apelido no perfil para entrar no ranking global.' : 'Ranking global ainda não configurado.' };
  const { error } = await s.from('scores').insert(row);
  return error ? { ok: false, reason: error.message } : { ok: true };
}

export async function topScores(opts: { game?: string; since?: string; daily?: boolean; limit?: number }) {
  const s = supabase();
  if (!s) return null;
  let q = s.from('scores').select('nick,game,score,day,created_at,player_id').order('score', { ascending: false }).limit(opts.limit ?? 50);
  if (opts.game) q = q.eq('game', opts.game);
  if (opts.since) q = q.gte('created_at', opts.since);
  if (opts.daily) q = q.eq('daily', true);
  const { data, error } = await q;
  if (error) throw error;
  return data as ScoreRow[];
}

const REPORTS_KEY = 'tanafut_reports_v1';
export interface Report { id: string; target: string; reason: string; at: number; status: 'aberta' | 'resolvida' }

export async function sendReport(target: string, reason: string) {
  const r: Report = { id: Math.random().toString(36).slice(2), target, reason: reason.slice(0, 500), at: Date.now(), status: 'aberta' };
  try {
    const list: Report[] = JSON.parse(localStorage.getItem(REPORTS_KEY) || '[]');
    localStorage.setItem(REPORTS_KEY, JSON.stringify([r, ...list].slice(0, 200)));
  } catch {}
  const s = supabase();
  let remote = false;
  if (s) remote = !(await s.from('reports').insert({ target, reason: r.reason })).error;
  return { ...r, remote };
}

export function localReports(): Report[] {
  try {
    return JSON.parse(localStorage.getItem(REPORTS_KEY) || '[]');
  } catch {
    return [];
  }
}
export function setLocalReports(list: Report[]) {
  try {
    localStorage.setItem(REPORTS_KEY, JSON.stringify(list));
  } catch {}
}
