import Link from 'next/link';
import { GAMES } from '@/lib/games';
import GameCard from '@/components/GameCard';
import AdSlot from '@/components/AdSlot';
import { ContinueLink, DailyGrid, Scoreboard } from '@/components/HomeWidgets';

const CATS = ['Desafio', 'Quiz', 'Estratégia', 'Em grupo'] as const;

export default function Home() {
  return (
    <div className="space-y-12 pt-6">
      <section className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-[#0d2a1b] via-panel to-pitch p-6 sm:p-10">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[18px] border-neon/10" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 right-24 h-72 w-72 rounded-full bg-neon/10 blur-3xl" />
        <p className="chip border-neon/40 text-neon">30 modos · 2.000+ jogadores reais · grátis</p>
        <h1 className="h-display mt-4 max-w-3xl text-6xl leading-[0.9] sm:text-8xl">
          Prove que você <span className="text-neon">entende de bola</span>.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-[#cfe0d6]">Grades, bingo, quizzes, draft e salas privadas para jogar com os amigos. Sem cadastro: escolha um apelido e jogue.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/desafio-do-dia" className="btn-neon min-h-12 px-6 text-lg">Desafio do Dia</Link>
          <Link href="/multiplayer" className="btn-gold min-h-12 px-6 text-lg">Criar sala privada</Link>
          <Link href="/jogos" className="btn-ghost min-h-12 px-6 text-lg">Ver todos os jogos</Link>
        </div>
      </section>

      <Scoreboard />

      <Link href="/leilao" className="group grid items-center gap-4 overflow-hidden rounded-3xl bg-gradient-to-r from-[#0f8a43] via-[#0b6e36] to-[#1d3fd8] p-6 text-white shadow-xl sm:grid-cols-[auto_1fr_auto] sm:p-8">
        <span className="h-display text-7xl text-gold">R$ 100</span>
        <span>
          <span className="chip border-white/40 text-white">Novo · 2 a 16 técnicos</span>
          <span className="h-display mt-2 block text-4xl">Leilão TANA</span>
          <span className="block max-w-xl text-white/85">Lances de 10 segundos, elenco de 5 ou 11 e campeonato simulado: pontos corridos, mata-mata ou os dois. Dá para treinar contra bots.</span>
        </span>
        <span className="btn-gold min-h-14 px-8 text-lg group-hover:brightness-110">Criar sala</span>
      </Link>

      <AdSlot format="faixa" />

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="h-display text-4xl">Desafios de hoje</h2>
            <p className="text-mute">Iguais para todo mundo. Volte amanhã para manter a sequência.</p>
          </div>
          <ContinueLink />
        </div>
        <DailyGrid limit={8} />
      </section>

      <section className="grid items-center gap-6 rounded-3xl border border-gold/30 bg-gradient-to-r from-[#2a2208] to-panel p-6 sm:grid-cols-[1fr_auto] sm:p-8">
        <div>
          <p className="chip border-gold/40 text-gold">Multiplayer</p>
          <h2 className="h-display mt-2 text-5xl">Sala privada com os amigos</h2>
          <p className="mt-2 max-w-xl text-[#e7dcb8]">Crie uma sala, mande o código e joguem Quiz em Grupo, Duelo X1 ou Draft em Grupo com placar ao vivo e revanche.</p>
        </div>
        <Link href="/multiplayer" className="btn-gold min-h-14 px-8 text-lg">Jogar agora</Link>
      </section>

      {CATS.map((c) => (
        <section key={c}>
          <h2 className="h-display mb-4 text-4xl">{c === 'Desafio' ? 'Desafios' : c === 'Quiz' ? 'Quizzes' : c === 'Em grupo' ? 'Em grupo, no mesmo celular' : 'Estratégia'}</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {GAMES.filter((g) => g.category === c).map((g) => <GameCard key={g.slug} g={g} />)}
          </div>
        </section>
      ))}
    </div>
  );
}
