'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { GAMES } from '@/lib/games';
import { markHost, newRoomCode, validCode } from '@/lib/realtime';
import { remoteEnabled } from '@/lib/remote';
import { setNick, useMounted, useProfile } from '@/lib/profile';

const MODES = GAMES.filter((g) => g.slug.startsWith('mp-'));

export default function MultiplayerHome() {
  const router = useRouter();
  const sp = useSearchParams();
  const p = useProfile();
  const mounted = useMounted();
  const initial = MODES.find((m) => m.slug === sp.get('modo'))?.slug ?? 'mp-quiz';
  const [mode, setMode] = useState(initial);
  const [code, setCode] = useState('');
  const [nick, setN] = useState<string | null>(null);
  const value = nick ?? (mounted ? p.nick : '');
  const okNick = /^[\p{L}\p{N} _.-]{3,20}$/u.test(value.trim());
  const online = remoteEnabled();

  const saveNick = () => { if (okNick && value.trim() !== p.nick) setNick(value.trim()); };
  const create = () => {
    if (!okNick) return;
    saveNick();
    const c = newRoomCode();
    markHost(c);
    router.push(`/multiplayer/sala/${c}?modo=${mode}`);
  };
  const join = (e: React.FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!okNick || !validCode(c)) return;
    saveNick();
    router.push(`/multiplayer/sala/${c}`);
  };

  return (
    <div className="space-y-6">
      {!online && (
        <div className="rounded-2xl border border-gold/40 bg-gold/10 p-4 text-sm">
          <b className="text-gold">Modo local.</b> As salas funcionam entre abas e janelas deste navegador (dá para testar abrindo o link em outra aba). Para jogar com amigos em outros aparelhos, o dono do site precisa configurar o Supabase Realtime (veja o README).
        </div>
      )}
      <label className="card block p-5">
        <span className="text-sm font-bold text-mute">Seu apelido na sala</span>
        <input className="input mt-2 w-full" value={value} maxLength={20} onChange={(e) => setN(e.target.value)} placeholder="3 a 20 letras" />
        {!okNick && value.length > 0 && <span className="mt-1 block text-xs text-bad">Use de 3 a 20 letras, números, espaço, ponto ou hífen.</span>}
      </label>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="card space-y-3 p-5">
          <h2 className="h-display text-4xl">Criar sala</h2>
          <div className="grid gap-2" role="radiogroup" aria-label="Modo de jogo">
            {MODES.map((m) => (
              <button key={m.slug} role="radio" aria-checked={mode === m.slug} onClick={() => setMode(m.slug)} className={`rounded-xl border p-3 text-left transition ${mode === m.slug ? 'border-neon bg-neon/10' : 'border-line hover:border-neon/60'}`}>
                <b className="h-display text-2xl" style={{ color: m.accent }}>{m.name}</b>
                <span className="block text-sm text-mute">{m.short}</span>
              </button>
            ))}
          </div>
          <button className="btn-neon min-h-12 w-full text-lg" disabled={!okNick} onClick={create}>Criar sala</button>
        </section>
        <section className="card space-y-3 p-5">
          <h2 className="h-display text-4xl">Entrar com código</h2>
          <form onSubmit={join} className="space-y-3">
            <input className="input h-display w-full text-center text-4xl uppercase tracking-[0.3em]" maxLength={5} value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="ABCDE" aria-label="Código da sala" />
            <button className="btn-gold min-h-12 w-full text-lg" disabled={!okNick || !validCode(code)}>Entrar</button>
          </form>
          <ul className="list-disc space-y-1 pl-5 text-sm text-mute">
            <li>O código tem 5 caracteres e aparece no topo da sala.</li>
            <li>Também dá para entrar direto pelo link de convite.</li>
            <li>Quem cria a sala é o anfitrião: escolhe o modo, começa e chama a revanche.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
