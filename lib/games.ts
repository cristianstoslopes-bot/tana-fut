export type GameCategory = 'Desafio' | 'Quiz' | 'Estratégia' | 'Em grupo' | 'Multiplayer';

export interface GameInfo {
  slug: string;
  name: string;
  short: string;
  rules: string[];
  category: GameCategory;
  /** Nome da mecânica equivalente, para quem conhece outros jogos do gênero. */
  genre: string;
  daily?: boolean;
  tag?: 'Novo' | 'Popular';
  accent: string; // cor do card
  glyph: string; // texto grande do card
}

export const GAMES: GameInfo[] = [
  { slug: 'raridade', name: 'Raridade', short: 'Acerte respostas certas e pouco lembradas. Quanto mais rara, mais pontos.', genre: 'Respostas raras', category: 'Desafio', daily: true, tag: 'Popular', accent: '#22E57A', glyph: '0',
    rules: ['Cada rodada traz uma categoria, como "Brasileiros que jogaram no Barcelona".', 'Digite um jogador que se encaixe. Resposta errada vale 0.', 'Quanto menos famoso o jogador certo, mais pontos (até 100).', '5 rodadas.'] },
  { slug: 'craquele', name: 'Craquele', short: 'Descubra o sobrenome do craque em 6 tentativas, letra por letra.', genre: 'Palavra do dia', category: 'Desafio', daily: true, tag: 'Popular', accent: '#F5C542', glyph: 'C',
    rules: ['O nome escondido é de um jogador do banco TANA FUT.', 'Verde: letra certa no lugar certo. Amarelo: letra existe em outra posição. Cinza: não existe.', '6 tentativas. Acentos são ignorados.', 'Depois da 3ª tentativa aparece uma pista.'] },
  { slug: 'escalacao-perdida', name: 'Escalação Perdida', short: 'Complete a escalação titular de um jogo histórico.', genre: 'Escalação histórica', category: 'Quiz', daily: true, accent: '#4ADE80', glyph: 'XI',
    rules: ['Você vê a partida, o placar e o desenho tático.', 'Digite os nomes dos titulares em qualquer ordem. Aceitamos sobrenome e apelido.', 'Cada acerto vale 10 pontos; desistir revela todos.', '3 minutos.'] },
  { slug: 'trajetoria', name: 'Trajetória', short: 'Descubra o jogador pelos clubes por onde passou.', genre: 'Caminho na carreira', category: 'Quiz', daily: true, tag: 'Popular', accent: '#38BDF8', glyph: '→',
    rules: ['Os clubes aparecem na ordem da carreira, com os anos.', 'Você tem 5 chutes. Cada erro revela uma pista extra.', 'Pontos: 100 no primeiro chute, caindo 20 por erro.', '5 jogadores por partida.'] },
  { slug: 'bingo', name: 'Bingo da Bola', short: 'Encaixe cada jogador sorteado na cartela certa.', genre: 'Bingo', category: 'Estratégia', daily: true, accent: '#FB923C', glyph: 'B',
    rules: ['A cartela tem 16 condições fáceis: clubes grandes, seleções, posição e década.', 'Só saem jogadores conhecidos, um por vez. Veja a carreira dele no cartão e clique na casa em que ele se encaixa, ou pule.', 'Casa errada custa uma vida (3 vidas).', 'Complete a cartela com o menor número de jogadores.'] },
  { slug: 'conexoes', name: 'Conexões', short: 'Separe 16 jogadores em 4 grupos com algo em comum.', genre: 'Conexões', category: 'Desafio', daily: true, tag: 'Novo', accent: '#A78BFA', glyph: '4×4',
    rules: ['Selecione 4 jogadores e confirme.', 'Os grupos são clube, seleção, posição ou prêmio em comum.', 'Você pode errar 4 vezes.', 'Pontos por grupo encontrado e bônus por poucos erros.'] },
  { slug: 'quiz-jogador', name: 'Quiz do Jogador', short: '10 perguntas rápidas sobre craques: idade, clube, seleção e mais.', genre: 'Perguntas de múltipla escolha', category: 'Quiz', accent: '#22D3EE', glyph: '?',
    rules: ['10 perguntas de múltipla escolha geradas a partir do banco.', '15 segundos por pergunta.', 'Acerto vale 50 + bônus de velocidade.', 'Sequências de acertos multiplicam o bônus.'] },
  { slug: 'quem-sou-eu', name: 'Quem Sou Eu?', short: 'As pistas aparecem aos poucos. Acerte cedo para pontuar mais.', genre: 'Pistas progressivas', category: 'Quiz', daily: true, accent: '#F472B6', glyph: '?!',
    rules: ['A primeira pista aparece na hora; uma nova a cada 8 segundos.', 'Digite o nome. Erro libera a próxima pista.', 'Pontos: 100 menos 12 por pista aberta.', '5 jogadores por partida, 3 erros por jogador.'] },
  { slug: 'quem-e-na-foto', name: 'Quem é na Foto?', short: 'Reconheça o jogador pela foto, que vai ficando mais nítida.', genre: 'Adivinhe pela foto', category: 'Quiz', tag: 'Popular', accent: '#E879F9', glyph: '◉',
    rules: ['A foto começa desfocada e fica nítida em 12 segundos.', 'Escolha entre 4 nomes.', 'Quanto antes acertar, mais pontos.', '10 fotos por partida.'] },
  { slug: 'clube-misterioso', name: 'Clube Misterioso', short: 'Descubra o clube pelo escudo, país, estádio e jogadores.', genre: 'Adivinhe o clube', category: 'Quiz', accent: '#FACC15', glyph: '⛨',
    rules: ['Você vê escudo (quando há imagem livre) e pistas do clube.', 'Escolha entre 4 opções.', 'Cada pista extra reduz os pontos.', '8 clubes por partida.'] },
  { slug: 'grade', name: 'Grade Tática', short: 'Preencha a grade 3×3 com jogadores que cumpram linha e coluna.', genre: 'Grade de futebol', category: 'Desafio', daily: true, tag: 'Popular', accent: '#34D399', glyph: '#',
    rules: ['Linhas e colunas trazem camisa do clube, bandeira da seleção, posição ou prêmio.', 'Clique numa casa e digite um jogador que cumpra as duas condições. Sem repetir.', '3 minutos para encher as 9 casas; errar não tira tentativa.', 'Respostas raras valem mais; grade completa ganha bônus e o tempo que sobrou.'] },
  { slug: 'mais-ou-menos', name: 'Mais ou Menos', short: 'O próximo jogador tem mais ou menos? Mantenha a sequência.', genre: 'Maior ou menor', category: 'Desafio', accent: '#60A5FA', glyph: '↕',
    rules: ['Compare altura, idade, número de clubes ou artigos na Wikipédia.', 'Escolha "Mais" ou "Menos" para o jogador da direita.', 'Empate conta como acerto.', 'Um erro encerra a partida.'] },
  { slug: 'trivia', name: 'Trivia TANA', short: 'Perguntas sobre Copas, clubes e histórias do futebol.', genre: 'Trivia', category: 'Quiz', daily: true, accent: '#F87171', glyph: 'T',
    rules: ['10 perguntas de um banco curado.', '20 segundos por pergunta.', 'Acerto vale 60 + bônus de tempo.', 'Explicação após cada resposta.'] },
  { slug: 'que-selecao', name: 'Que Seleção?', short: 'Veja o jogador e acerte o país que ele defende.', genre: 'Nacionalidade', category: 'Quiz', accent: '#2DD4BF', glyph: '⚑',
    rules: ['Foto e nome do jogador.', 'Escolha a seleção entre 4 opções.', '10 segundos por jogador.', '12 jogadores por partida.'] },
  { slug: 'mercado', name: 'Mercado da Bola', short: 'De onde veio? Para onde foi? Acerte as transferências.', genre: 'Transferências', category: 'Quiz', accent: '#FDE047', glyph: '⇄',
    rules: ['Perguntas sobre transferências reais registradas na Wikidata.', 'Escolha o clube certo entre 4 opções.', '15 segundos por pergunta.', '10 perguntas.'] },
  { slug: 'ordem-certa', name: 'Ordem Certa', short: 'Coloque 5 jogadores em ordem de altura, idade ou fama.', genre: 'Ranking', category: 'Estratégia', accent: '#C084FC', glyph: '1-5',
    rules: ['Ordene do maior para o menor usando as setas.', 'Confirme quando achar que está certo.', 'Cada posição correta vale 20 pontos.', '5 rodadas.'] },
  { slug: 'super-draft', name: 'Super Draft', short: 'Monte seu 4-3-3 escolhendo entre 3 opções por posição.', genre: 'Draft', category: 'Estratégia', tag: 'Novo', accent: '#22E57A', glyph: '4-3-3',
    rules: ['Para cada vaga do 4-3-3 você vê 3 jogadores e escolhe 1.', 'Força = Índice TANA (fama e prêmios). Entrosamento: mesma seleção ou clube rende bônus.', 'No fim, seu time enfrenta um time sorteado em uma simulação.', 'Pontuação = força + entrosamento + bônus de vitória.'] },
  { slug: 'conhecimento-geral', name: 'Conhecimento Geral', short: 'Dez perguntas que ficam cada vez mais difíceis. Três vidas.', genre: 'Escada de dificuldade', category: 'Quiz', accent: '#FB7185', glyph: '10',
    rules: ['Perguntas de dificuldade crescente.', 'Você tem 3 vidas.', 'Pontos sobem a cada degrau: 50, 75, 100…', 'Chegar ao fim dá bônus de 300.'] },
  { slug: 'quem-e-o-craque', name: 'Quem é o Craque?', short: 'Foto borrada e 8 chutes: time, nacionalidade, posição, idade e camisa dão as pistas.', genre: 'Adivinhe por atributos', category: 'Desafio', daily: true, tag: 'Novo', accent: '#4ADE80', glyph: '?',
    rules: ['Existe um craque secreto em atividade; a foto começa borrada e clareia a cada chute.', 'Cada chute mostra time, nacionalidade, posição, idade e número da camisa.', 'Verde é igual; laranja é perto (mesma liga, mesmo continente, até 2 de diferença). Setas dizem se é mais ou menos.', '8 chutes. Jogar com a foto escondida vale +50.'] },
  { slug: 'campo-minado', name: 'Campo Minado', short: 'Clique só nos jogadores certos. Há minas escondidas no meio.', genre: 'Campo minado', category: 'Estratégia', tag: 'Novo', accent: '#F87171', glyph: '✹',
    rules: ['Cada campo tem 16 jogadores e uma condição.', '10 cumprem a condição; 6 são minas.', 'Acerto vale 10; limpar o campo vale +50.', 'Clicou numa mina, o campo acaba. 3 campos.'] },
  { slug: 'lista-completa', name: 'Lista Completa', short: 'Descubra os 10 jogadores mais famosos de um clube ou seleção.', genre: 'Complete a lista', category: 'Desafio', daily: true, accent: '#FBBF24', glyph: '10',
    rules: ['A lista tem os 10 mais famosos do banco para a condição.', 'Digite nomes em qualquer ordem.', '150 segundos.', '30 pontos por nome; lista completa vale +200.'] },
  { slug: 'pressao-alta', name: 'Pressão Alta', short: 'Categorias em sequência rápida: bata a meta de 10 antes do tempo.', genre: 'Contra o relógio', category: 'Desafio', accent: '#FB7185', glyph: '90s',
    rules: ['Aparece uma categoria (clube, seleção, prêmio, década).', 'Diga qualquer jogador que se encaixe e vem a próxima.', 'Sem repetir jogador. 3 pulos.', 'Meta: 10 acertos em 90 segundos.'] },
  { slug: 'temperatura', name: 'Temperatura', short: 'Ache o jogador secreto: cada chute diz se está quente ou frio.', genre: 'Proximidade', category: 'Desafio', daily: true, tag: 'Novo', accent: '#F97316', glyph: '°',
    rules: ['Cada chute recebe de 0° a 100°.', 'Esquenta: mesma seleção, posição, clubes em comum e idade parecida.', 'Os chutes ficam ordenados do mais quente ao mais frio.', 'Até 15 chutes.'] },
  { slug: 'corrente', name: 'Corrente', short: 'Ligue dois craques por companheiros de time, elo por elo.', genre: 'Ligação entre jogadores', category: 'Estratégia', tag: 'Novo', accent: '#2DD4BF', glyph: '⛓',
    rules: ['Você recebe um jogador de partida e um de chegada.', 'Cada elo precisa ter jogado no mesmo clube e na mesma época que o anterior.', 'Feche a corrente com o menor número de elos.', 'Até 6 elos.'] },
  { slug: 'jogo-da-velha', name: 'Jogo da Velha da Bola', short: 'Dois jogadores no mesmo celular: marque casas da grade dizendo nomes certos.', genre: 'Velha com trivia', category: 'Em grupo', accent: '#A3E635', glyph: 'X·O',
    rules: ['Grade 3×3 com condições nas linhas e colunas.', 'Na sua vez, escolha uma casa e diga um jogador que cumpra as duas.', 'Errou, perde a vez.', 'Três em linha vence.'] },
  { slug: 'impostor', name: 'Impostor', short: 'Todos sabem o jogador secreto, menos um. Descubram quem é o impostor.', genre: 'Jogo de festa', category: 'Em grupo', tag: 'Novo', accent: '#E879F9', glyph: '?!',
    rules: ['3 a 10 pessoas, passando o celular.', 'Cada um vê seu papel em segredo.', 'Em roda, cada um dá uma pista sem dizer o nome.', 'Votem em quem é o impostor.'] },
  { slug: 'mp-quiz', name: 'Quiz em Grupo', short: 'Até 8 amigos na mesma sala respondendo ao mesmo tempo.', genre: 'Quiz multiplayer', category: 'Multiplayer', accent: '#22E57A', glyph: '8',
    rules: ['Crie uma sala e mande o código.', '10 perguntas, 15 segundos cada.', 'Pontos por acerto e por velocidade.', 'Ranking da sala ao vivo e revanche.'] },
  { slug: 'mp-duelo', name: 'Duelo X1', short: 'Mano a mano: quem responde primeiro e certo leva o ponto.', genre: 'Head-to-head', category: 'Multiplayer', tag: 'Popular', accent: '#F5C542', glyph: 'X1',
    rules: ['Sala para 2 pessoas.', '7 perguntas. Primeiro a acertar leva o ponto; erro dá o ponto ao rival.', 'Melhor de 7.', 'Revanche com um clique.'] },
  { slug: 'leilao', name: 'Leilão TANA', short: 'Arremate craques com R$ 100, escale no campo e dispute o campeonato ao vivo.', genre: 'Leilão de jogadores', category: 'Multiplayer', tag: 'Novo', accent: '#F5C542', glyph: 'R$',
    rules: ['2 a 16 técnicos por sala (complete com bots se quiser).', 'Cada um tem R$ 100; os jogadores vão a leilão um por um, 10 segundos cada, e todo lance garante 3 segundos.', 'Arrematou? “É SEU!”: escolha a vaga dele no campo.', 'Time de 5 ou de 11, com formação e posições.', 'Campeonato ao vivo em pontos corridos, mata-mata ou os dois, com postura e estilo ajustáveis durante o jogo.'] },
  { slug: 'mp-draft', name: 'Draft em Grupo', short: 'Escolham jogadores em turnos e vejam quem monta o melhor time.', genre: 'Draft multiplayer', category: 'Multiplayer', accent: '#38BDF8', glyph: 'D',
    rules: ['2 a 6 técnicos escolhem em turnos (ida e volta).', 'Cada um monta 5 jogadores: GOL, DEF, MEI, ATA e um curinga.', '20 segundos por escolha.', 'Vence quem somar mais força + entrosamento.'] },
  { slug: 'salas', name: 'Salas Privadas', short: 'Crie ou entre numa sala com código e escolha o modo.', genre: 'Sala privada', category: 'Multiplayer', accent: '#A78BFA', glyph: '#',
    rules: ['Criar sala gera um código de 5 letras.', 'Entre pelo código ou pelo link.', 'O anfitrião escolhe o modo: Quiz, Duelo ou Draft.', 'Ranking da sala e revanche.'] },
];

export const SOLO_GAMES = GAMES.filter((g) => g.category !== 'Multiplayer');
export const DAILY_GAMES = GAMES.filter((g) => g.daily);
export function gameBySlug(slug: string) {
  return GAMES.find((g) => g.slug === slug);
}
