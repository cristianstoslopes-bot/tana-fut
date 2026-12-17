'use client';

/**
 * Transporte das salas multiplayer.
 * - Com Supabase configurado: canal Realtime (broadcast), funciona entre aparelhos pela internet.
 * - Sem Supabase: BroadcastChannel do navegador, funciona entre abas/janelas do MESMO navegador
 *   (útil para testar). A interface avisa claramente quando está nesse modo.
 */
import { supabase } from './remote';

export type Msg = Record<string, unknown> & { t: string };
export interface Transport {
  kind: 'online' | 'local';
  send: (m: Msg) => void;
  close: () => void;
}

export function connectRoom(code: string, onMsg: (m: Msg) => void, onReady?: () => void): Transport {
  const s = supabase();
  if (s) {
    const ch = s.channel(`tanafut:${code}`, { config: { broadcast: { self: false, ack: false } } });
    ch.on('broadcast', { event: 'm' }, ({ payload }) => onMsg(payload as Msg)).subscribe((status) => {
      if (status === 'SUBSCRIBED') onReady?.();
    });
    return {
      kind: 'online',
      send: (m) => void ch.send({ type: 'broadcast', event: 'm', payload: m }),
      close: () => void s.removeChannel(ch),
    };
  }
  const bc = new BroadcastChannel(`tanafut-room-${code}`);
  bc.onmessage = (e) => onMsg(e.data as Msg);
  setTimeout(() => onReady?.(), 0);
  let closed = false;
  return {
    kind: 'local',
    send: (m) => {
      if (closed) return;
      try {
        bc.postMessage(m);
      } catch {}
    },
    close: () => {
      closed = true;
      bc.close();
    },
  };
}

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newRoomCode() {
  let s = '';
  const a = crypto.getRandomValues(new Uint32Array(5));
  for (const n of a) s += ALPHA[n % ALPHA.length];
  return s;
}
export const validCode = (c: string) => /^[A-HJ-NP-Z2-9]{5}$/.test(c);

export function markHost(code: string) {
  try { sessionStorage.setItem('tanafut_host_' + code, '1'); } catch {}
}
export function isHost(code: string) {
  try { return sessionStorage.getItem('tanafut_host_' + code) === '1'; } catch { return false; }
}

/* ---------- Vitrine de salas abertas (só com Supabase) ---------- */
export interface OpenRoom {
  code: string;
  host: string;
  pool: string;
  desc: string;
  n: number;
  max: number;
  at: number;
}

/** Canal onde os anfitriões de salas públicas anunciam a sala a cada poucos segundos. */
export function lobbyChannel(onRoom?: (r: OpenRoom) => void): { announce: (r: Omit<OpenRoom, 'at'>) => void; close: () => void } | null {
  const s = supabase();
  if (!s) return null;
  const ch = s.channel('tanafut:vitrine-leilao', { config: { broadcast: { self: false, ack: false } } });
  ch.on('broadcast', { event: 'room' }, ({ payload }) => onRoom?.({ ...(payload as OpenRoom), at: Date.now() })).subscribe();
  return {
    announce: (r) => void ch.send({ type: 'broadcast', event: 'room', payload: r }),
    close: () => void s.removeChannel(ch),
  };
}
