import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Anuncie no TANA FUT', description: 'Formatos de publicidade no TANA FUT.' };

const FORMATS = [
  ['Faixa no topo', 'Aparece logo abaixo do menu em todas as páginas de jogo.'],
  ['Banner na home e no leilão', 'Entre as seções da página inicial e da página do leilão.'],
  ['Caixa lateral nos jogos', 'Ao lado do jogo, no computador; abaixo do jogo, no celular.'],
  ['Patrocínio de modo', 'Seu nome no Desafio do Dia ou numa liga do leilão.'],
];

export default function Anuncie() {
  const contact = process.env.NEXT_PUBLIC_ADS_CONTACT;
  const href = contact ? (contact.includes('@') && !contact.startsWith('http') ? `mailto:${contact}?subject=Anúncio no TANA FUT` : contact) : null;
  return (
    <div className="mx-auto max-w-3xl space-y-6 py-8">
      <h1 className="h-display text-6xl">Anuncie no TANA FUT</h1>
      <p className="text-mute">Jogos de futebol em português para quem acompanha o esporte todo dia. Escolha um formato e fale com a gente.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {FORMATS.map(([t, d]) => (
          <div key={t} className="card p-5">
            <b className="text-gold">{t}</b>
            <p className="mt-1 text-sm text-mute">{d}</p>
          </div>
        ))}
      </div>
      {href ? (
        <a className="btn-gold inline-flex" href={href}>
          Falar sobre anúncio
        </a>
      ) : (
        <p className="rounded-2xl border border-gold/40 bg-gold/10 p-4 text-sm">
          <b className="text-gold">Contato ainda não configurado.</b> O dono do site precisa definir a variável <code>NEXT_PUBLIC_ADS_CONTACT</code> (e-mail ou link de WhatsApp) na Vercel para este botão aparecer.
        </p>
      )}
      <Link className="btn-ghost inline-flex" href="/">
        Voltar ao início
      </Link>
    </div>
  );
}
