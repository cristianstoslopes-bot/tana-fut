import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Sobre e fontes' };

export default function Page() {
  return (
    <article className="prose-invert mx-auto max-w-3xl space-y-5 pt-6 text-[15px] leading-relaxed text-[#cfe0d6]">
      <h1 className="h-display text-6xl text-ink">Sobre o TANA FUT</h1>
      <p>TANA FUT é uma plataforma de jogos e quizzes de futebol em português, com identidade, código e conteúdo próprios. As mecânicas (grade, bingo, palavra do dia, draft…) são gêneros conhecidos de jogos de futebol; os nomes, o visual e as perguntas são nossos.</p>
      <h2 className="h-display text-3xl text-ink">De onde vêm os dados</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li><b>Jogadores e clubes:</b> <a className="text-neon underline" href="https://www.wikidata.org" target="_blank" rel="noopener noreferrer">Wikidata</a>, base aberta sob licença CC0. Usamos nome, nascimento, nacionalidade, posição, altura, pé, clubes com datas, seleção e prêmios. Os dados refletem o que estava registrado na Wikidata quando o banco foi gerado (a data aparece no rodapé dos dados).</li>
        <li><b>Fotos dos jogadores:</b> <a className="text-neon underline" href="https://commons.wikimedia.org" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>, somente arquivos com licença livre (CC BY, CC BY-SA, CC0, domínio público). Cada foto vem com autor, licença e link para o arquivo original no perfil do jogador. Quando não existe foto livre, mostramos as iniciais: nunca usamos foto de outra pessoa.</li>
        <li><b>Escudos:</b> também da Commons, só quando o arquivo tem licença livre. Muitos escudos são marcas registradas sem licença livre; nesses casos aparece um selo com as iniciais.</li>
        <li><b>Trivia e escalações históricas:</b> escritas e revisadas para o TANA FUT.</li>
        <li><b>Por que não Transfermarkt?</b> Os termos de uso do Transfermarkt proíbem copiar dados do site. Se você tiver uma API licenciada (por exemplo, de um provedor de dados esportivos), o painel admin tem o espaço para conectá-la.</li>
      </ul>
      <h2 className="h-display text-3xl text-ink">Índice TANA</h2>
      <p>No Super Draft e no Draft em Grupo, a força de cada jogador é o Índice TANA (60 a 99), calculado pela relevância (número de artigos na Wikipédia em vários idiomas e prêmios individuais). <b>Não é nota oficial</b> nem avaliação técnica.</p>
      <h2 className="h-display text-3xl text-ink">Privacidade</h2>
      <p>Sem cadastro. Seu apelido, pontos e histórico ficam no seu navegador. Se o ranking global estiver ligado, só enviamos apelido, jogo, pontuação e data.</p>
      <h2 className="h-display text-3xl text-ink">Achou um erro?</h2>
      <p>Use o botão “Reportar erro” no perfil do jogador ou no fim de cada partida. <Link className="text-neon underline" href="/jogadores">Ver biblioteca de jogadores</Link>.</p>
    </article>
  );
}
