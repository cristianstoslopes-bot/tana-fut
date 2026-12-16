'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { DB } from '@/lib/data';
import { resolvePlayer, searchPlayers } from '@/lib/data';
import type { Player } from '@/lib/types';
import PlayerPhoto from './PlayerPhoto';

export default function PlayerSearch({ db, onSubmit, placeholder = 'Digite o nome do jogador', disabled, button = 'Confirmar', autoFocus = true, resetKey }: {
  db: DB;
  onSubmit: (p: Player | null, raw: string) => void;
  placeholder?: string;
  disabled?: boolean;
  button?: string;
  autoFocus?: boolean;
  resetKey?: unknown;
}) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<Player[]>([]);
  const [active, setActive] = useState(-1);
  const ref = useRef<HTMLInputElement>(null);
  const id = useId();

  const [prevKey, setPrevKey] = useState(resetKey);
  if (prevKey !== resetKey) {
    setPrevKey(resetKey);
    setQ('');
    setItems([]);
  }
  useEffect(() => {
    if (autoFocus && !disabled) ref.current?.focus();
  }, [resetKey, autoFocus, disabled]);

  const submit = (val = q, picked?: Player) => {
    if (!val.trim()) return;
    const p = picked ?? resolvePlayer(db, val);
    setItems([]);
    setActive(-1);
    setQ('');
    onSubmit(p, val);
  };

  return (
    <div className="relative">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit(q, active >= 0 ? items[active] : undefined);
        }}
      >
        <input
          ref={ref}
          className="input w-full"
          value={q}
          disabled={disabled}
          maxLength={40}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={items.length > 0}
          aria-controls={id}
          onChange={(e) => {
            setQ(e.target.value);
            setItems(searchPlayers(db, e.target.value, 7));
            setActive(-1);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && items.length) {
              e.preventDefault();
              setActive((a) => (a + 1) % items.length);
            } else if (e.key === 'ArrowUp' && items.length) {
              e.preventDefault();
              setActive((a) => (a - 1 + items.length) % items.length);
            } else if (e.key === 'Escape') setItems([]);
          }}
        />
        <button className="btn-neon shrink-0" disabled={disabled || !q.trim()}>
          {button}
        </button>
      </form>
      {items.length > 0 && (
        <ul id={id} role="listbox" className="anim-pop absolute inset-x-0 top-full z-30 mt-2 max-h-80 overflow-auto rounded-xl border border-neon/60 bg-turf p-1.5 shadow-2xl shadow-black/60">
          {items.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === active}>
              <button
                type="button"
                onClick={() => submit(p.name, p)}
                className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-panel2 ${i === active ? 'bg-panel2' : ''}`}
              >
                <PlayerPhoto p={p} size={36} rounded="rounded-lg" />
                <span className="flex-1">
                  <b className="block leading-tight">{p.name}</b>
                  <span className="text-xs text-mute">
                    {p.nationality} · {p.pos}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
