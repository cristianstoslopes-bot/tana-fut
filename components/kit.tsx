'use client';

import { useEffect, useRef, useState } from 'react';

/** Cronômetro regressivo seguro: limpa o intervalo ao desmontar, pausar ou trocar a chave. */
export function useCountdown(seconds: number, running: boolean, onEnd: () => void, key: unknown) {
  const [left, setLeft] = useState(seconds);
  const [prev, setPrev] = useState<{ key: unknown; seconds: number }>({ key, seconds });
  if (prev.key !== key || prev.seconds !== seconds) {
    setPrev({ key, seconds });
    setLeft(seconds);
  }
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setLeft((l) => {
        if (l <= 1) {
          clearInterval(id);
          setTimeout(() => end.current(), 0);
          return 0;
        }
        return l - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, key]);
  return left;
}

export function TimerBar({ left, total }: { left: number; total: number }) {
  const pct = Math.max(0, Math.min(100, (left / Math.max(1, total)) * 100));
  return (
    <div className="h-2.5 overflow-hidden rounded-full border border-line bg-turf" role="timer" aria-label={`${left} segundos`}>
      <div className={`h-full transition-[width] duration-1000 ease-linear ${left <= total * 0.25 ? 'bg-bad' : 'bg-neon'}`} style={{ width: pct + '%' }} />
    </div>
  );
}

export function HUD({ items }: { items: { label: string; value: React.ReactNode; tone?: 'neon' | 'gold' | 'bad' }[] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(90px,1fr))] gap-2">
      {items.map((i) => (
        <div key={i.label} className="card px-3 py-2 text-center">
          <div className={`h-display text-3xl ${i.tone === 'gold' ? 'text-gold' : i.tone === 'bad' ? 'text-bad' : 'text-neon'}`}>{i.value}</div>
          <div className="text-xs font-semibold text-mute">{i.label}</div>
        </div>
      ))}
    </div>
  );
}

export function Feedback({ ok, children }: { ok: boolean | null; children: React.ReactNode }) {
  if (ok === null) return null;
  return <div className={`anim-rise rounded-xl border px-4 py-3 text-sm font-semibold ${ok ? 'border-neon/50 bg-neon/10 text-neon' : 'border-bad/50 bg-bad/10 text-red-300'}`}>{children}</div>;
}

export function Loading({ text = 'Carregando banco de jogadores…' }: { text?: string }) {
  return (
    <div className="grid min-h-[40vh] place-items-center text-mute">
      <div className="flex items-center gap-3">
        <span className="size-5 animate-spin rounded-full border-2 border-neon border-t-transparent" />
        {text}
      </div>
    </div>
  );
}
