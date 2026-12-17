'use client';

import { memo } from 'react';
import { PITCH_L, PITCH_W, frameAt, keeperColors, positions, type MTeam, type Script } from '@/lib/match';

function lum(hex: string) {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

const Lines = memo(function Lines() {
  const w = 0.35;
  const s = { fill: 'none', stroke: 'rgba(255,255,255,.75)', strokeWidth: w };
  return (
    <g>
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={i * 10.5} y={0} width={10.5} height={PITCH_W} fill={i % 2 ? '#1f8a43' : '#239a4b'} />
      ))}
      <rect x={0} y={0} width={PITCH_L} height={PITCH_W} {...s} />
      <line x1={PITCH_L / 2} y1={0} x2={PITCH_L / 2} y2={PITCH_W} {...s} />
      <circle cx={PITCH_L / 2} cy={PITCH_W / 2} r={9.15} {...s} />
      <circle cx={PITCH_L / 2} cy={PITCH_W / 2} r={0.5} fill="rgba(255,255,255,.8)" />
      {[0, 1].map((side) => {
        const x = side ? PITCH_L : 0,
          d = side ? -1 : 1;
        const rx = (w0: number) => (side ? x - w0 : x);
        return (
          <g key={side}>
            <rect x={rx(16.5)} y={PITCH_W / 2 - 20.16} width={16.5} height={40.32} {...s} />
            <rect x={rx(5.5)} y={PITCH_W / 2 - 9.16} width={5.5} height={18.32} {...s} />
            <circle cx={x + d * 11} cy={PITCH_W / 2} r={0.4} fill="rgba(255,255,255,.8)" />
            <path d={`M ${x + d * 16.5} ${PITCH_W / 2 - 7.3} A 9.15 9.15 0 0 ${side ? 0 : 1} ${x + d * 16.5} ${PITCH_W / 2 + 7.3}`} {...s} />
            <rect x={side ? PITCH_L : -2.2} y={PITCH_W / 2 - 3.66} width={2.2} height={7.32} fill="rgba(255,255,255,.25)" stroke="#fff" strokeWidth={0.3} />
          </g>
        );
      })}
    </g>
  );
});

/**
 * Campo 2D com os 22 (ou 10, no fut-5) jogadores e a bola.
 * `script` é o roteiro do minuto atual e `t` o segundo da partida.
 */
export default function MatchPitch({ teams, script, t, banner, className = '' }: { teams: [MTeam, MTeam]; script: Script | null; t: number; banner?: string | null; className?: string }) {
  const f = script ? frameAt(script, t) : { ball: { x: PITCH_L / 2, y: PITCH_W / 2 }, poss: 0 as const, holder: null, goal: false, kind: 'start' as const };
  const pos = positions(teams, f.ball, f.poss, f.holder, t);
  const holderName = f.holder ? teams[f.holder[0]].players[f.holder[1]]?.short : null;
  const hp = f.holder ? pos[f.holder[0]][f.holder[1]] : null;
  const gkc = keeperColors(teams[0].color, teams[1].color);
  return (
    <div className={`relative overflow-hidden rounded-xl border-2 border-white/60 bg-[#1f8a43] ${className}`}>
      <svg viewBox={`-3 -3 ${PITCH_L + 6} ${PITCH_W + 6}`} className="block h-auto w-full" role="img" aria-label="Campo com a partida simulada">
        <rect x={-3} y={-3} width={PITCH_L + 6} height={PITCH_W + 6} fill="#1b7a3b" />
        <Lines />
        {([0, 1] as const).map((ti) =>
          teams[ti].players.map((p, i) => {
            const q = pos[ti][i];
            if (!q) return null;
            const gk = p.role === 'GOL';
            const fill = gk ? gkc[ti] : teams[ti].color;
            const ink = lum(fill) > 0.6 ? '#0b1a12' : '#ffffff';
            const has = f.holder && f.holder[0] === ti && f.holder[1] === i;
            return (
              <g key={`${ti}-${i}`} transform={`translate(${q.x.toFixed(2)} ${q.y.toFixed(2)})`}>
                <circle r={has ? 2.5 : 2.15} fill={fill} stroke={has ? '#ffffff' : teams[ti].color2} strokeWidth={has ? 0.6 : 0.45} />
                <text y={0.72} textAnchor="middle" fontSize={2.05} fontWeight={800} fill={ink} style={{ fontFamily: 'system-ui, sans-serif' }}>
                  {p.num}
                </text>
                <title>{`${p.name} (${teams[ti].name})`}</title>
              </g>
            );
          }),
        )}
        {/* sombra e bola */}
        <ellipse cx={f.ball.x + 0.4} cy={f.ball.y + 0.5} rx={0.75} ry={0.45} fill="rgba(0,0,0,.35)" />
        <circle cx={f.ball.x} cy={f.ball.y} r={0.78} fill="#ffffff" stroke="#111" strokeWidth={0.2} />
        {holderName && hp && (
          <g transform={`translate(${hp.x.toFixed(2)} ${(hp.y - 4).toFixed(2)})`}>
            <rect x={-holderName.length * 0.65 - 0.9} y={-1.9} width={holderName.length * 1.3 + 1.8} height={2.8} rx={0.7} fill="rgba(0,0,0,.7)" />
            <text y={0.3} textAnchor="middle" fontSize={1.9} fontWeight={700} fill="#fff" style={{ fontFamily: 'system-ui, sans-serif' }}>
              {holderName}
            </text>
          </g>
        )}
      </svg>
      {banner && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="h-display anim-pop rounded-xl bg-black/70 px-5 py-2 text-center text-3xl text-gold sm:text-5xl">{banner}</span>
        </div>
      )}
    </div>
  );
}
