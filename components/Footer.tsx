import Link from 'next/link';
import Logo from './Logo';
import { ADS_LINK, ERROR_LINK, WHATSAPP_LABEL } from '@/lib/contact';

export default function Footer() {
  return (
    <footer className="border-t border-line bg-turf/60">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm text-mute sm:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo size={28} />
          <p className="max-w-sm">Jogos e quizzes de futebol em português. Dados de jogadores e clubes da Wikidata (CC0); fotos da Wikimedia Commons com autor e licença em cada perfil.</p>
        </div>
        <div className="flex flex-col gap-2">
          <Link href="/jogos" className="hover:text-neon">Todos os jogos</Link>
          <Link href="/desafio-do-dia" className="hover:text-neon">Desafio do Dia</Link>
          <Link href="/multiplayer" className="hover:text-neon">Salas multiplayer</Link>
          <Link href="/ranking" className="hover:text-neon">Ranking</Link>
        </div>
        <div className="flex flex-col gap-2">
          <Link href="/jogadores" className="hover:text-neon">Biblioteca de jogadores</Link>
          <Link href="/clubes" className="hover:text-neon">Biblioteca de clubes</Link>
          <Link href="/sobre" className="hover:text-neon">Sobre e créditos</Link>
          <Link href="/admin" className="hover:text-neon">Painel administrativo</Link>
        </div>
        <div className="flex flex-col gap-2">
          <b className="text-ink">Contato (WhatsApp)</b>
          <span>{WHATSAPP_LABEL}</span>
          <a href={ERROR_LINK} target="_blank" rel="noopener noreferrer" className="hover:text-neon">Achou um erro? Avise aqui</a>
          <a href={ADS_LINK} target="_blank" rel="noopener noreferrer" className="hover:text-neon">Anuncie no TANA FUT</a>
        </div>
      </div>
    </footer>
  );
}
