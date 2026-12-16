'use client';

import { useRef, useState } from 'react';
import { SOLO_GAMES, gameBySlug } from '@/lib/games';
import { ACHIEVEMENTS, displayName, exportProfile, importProfile, levelName, levelOf, resetProfile, setNick, useMounted, useProfile } from '@/lib/profile';
import { Loading } from './kit';

export default function ProfilePage() {
  const p = useProfile();
  const mounted = useMounted();
  const [nick, setN] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const file = useRef<HTMLInputElement>(null);
  if (!mounted) return <Loading text="Carregando perfil…" />;
  const lv = levelOf(p.xp);
  const value = nick ?? p.nick;
  const valid = /^[\p{L}\p{N} _.-]{3,20}$/u.test(value.trim());
  const played = new Set(p.history.map((h) => h.game)).size;
  return (
    <div className="space-y-6">
      <section className="card grid gap-6 p-6 md:grid-cols-[1fr_1.2fr]">
        <div>
          <p className="text-sm text-mute">Jogando como</p>
          <h2 className="h-display text-5xl">{displayName(p)}</h2>
          <p className="text-gold">Nível {lv.level} · {levelName(lv.level)}</p>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-turf" role="progressbar" aria-valuenow={Math.round(lv.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso de nível">
            <div className="h-full bg-neon" style={{ width: `${lv.progress * 100}%` }} />
          </div>
          <p className="mt-1 text-xs text-dim">{p.xp} XP · próximo nível em {lv.next} XP</p>
          <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!valid) return; setNick(value.trim()); setN(null); setMsg('Apelido salvo.'); }}>
            <input className="input flex-1" value={value} maxLength={20} onChange={(e) => setN(e.target.value)} placeholder="Seu apelido (3 a 20 letras)" aria-label="Apelido" />
            <button className="btn-neon" disabled={!valid || value.trim() === p.nick}>Salvar</button>
          </form>
          {msg && <p className="mt-1 text-sm text-neon">{msg}</p>}
          <p className="mt-2 text-xs text-dim">Seu progresso fica salvo neste navegador. Login com conta (para sincronizar entre aparelhos) depende do Supabase estar configurado; veja o README.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            ['Partidas', p.history.length],
            ['Vitórias', p.history.filter((h) => h.won).length],
            ['Jogos diferentes', `${played}/${SOLO_GAMES.length}`],
            ['Sequência diária', `${p.streak.days} d`],
          ].map(([l, v]) => (
            <div key={l} className="rounded-xl bg-turf p-3">
              <div className="text-xs font-bold uppercase text-mute">{l}</div>
              <div className="h-display text-4xl text-neon">{v}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-6">
        <h2 className="h-display mb-3 text-3xl">Medalhas ({Object.keys(p.achievements).length}/{ACHIEVEMENTS.length})</h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ACHIEVEMENTS.map((a) => {
            const got = p.achievements[a.id];
            return (
              <li key={a.id} className={`flex items-center gap-3 rounded-xl border p-3 ${got ? 'border-gold/50 bg-gold/10' : 'border-line opacity-60'}`}>
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg font-black ${got ? 'bg-gold text-pitch' : 'bg-panel2 text-dim'}`}>{got ? '★' : '?'}</span>
                <span><b className="block">{a.name}</b><span className="text-xs text-mute">{a.desc}</span></span>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="h-display mb-3 text-3xl">Recordes</h2>
          {Object.keys(p.best).length ? (
            <ul className="space-y-1 text-sm">
              {Object.entries(p.best).sort((a, b) => b[1] - a[1]).map(([g, s]) => (
                <li key={g} className="flex justify-between rounded-lg bg-turf px-3 py-2"><span>{gameBySlug(g)?.name ?? g}</span><b className="text-gold">{s}</b></li>
              ))}
            </ul>
          ) : <p className="text-mute">Jogue uma partida para registrar recordes.</p>}
        </section>
        <section className="card p-6">
          <h2 className="h-display mb-3 text-3xl">Histórico</h2>
          {p.history.length ? (
            <ul className="max-h-96 space-y-1 overflow-auto text-sm">
              {p.history.slice(0, 100).map((h, i) => (
                <li key={i} className="flex justify-between gap-2 rounded-lg bg-turf px-3 py-2">
                  <span>{gameBySlug(h.game)?.name ?? h.game}{h.daily ? ' · diário' : ''}<span className="block text-xs text-dim">{new Date(h.at).toLocaleString('pt-BR')}</span></span>
                  <span className="text-right"><b className={h.won ? 'text-neon' : ''}>{h.score}</b><span className="block text-xs text-dim">{h.correct}/{h.total}</span></span>
                </li>
              ))}
            </ul>
          ) : <p className="text-mute">Nenhuma partida ainda.</p>}
        </section>
      </div>

      <section className="card flex flex-wrap items-center gap-2 p-6">
        <h2 className="h-display mr-auto text-3xl">Dados do perfil</h2>
        <button className="btn" onClick={() => {
          const blob = new Blob([exportProfile()], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'tanafut-perfil.json';
          a.click();
          URL.revokeObjectURL(a.href);
        }}>Exportar</button>
        <button className="btn" onClick={() => file.current?.click()}>Importar</button>
        <input ref={file} type="file" accept="application/json" hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setMsg(importProfile(await f.text()) ? 'Perfil importado.' : 'Arquivo inválido.');
          e.target.value = '';
        }} />
        <button className="btn-ghost text-bad" onClick={() => { if (confirm('Apagar todo o progresso deste navegador? Isso não pode ser desfeito.')) { resetProfile(); setMsg('Perfil zerado.'); } }}>Zerar progresso</button>
      </section>
    </div>
  );
}
