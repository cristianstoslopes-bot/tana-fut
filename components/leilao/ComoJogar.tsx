/** Passo a passo do Leilão TANA, com as regras escritas pelo TANA FUT. */
const STEPS: [string, string, string[]][] = [
  [
    '1',
    'Saguão',
    [
      'Crie uma sala e mande o convite, ou treine contra bots. De 2 a 16 técnicos.',
      'Escolha o escudo do seu clube (cada técnico tem o seu) e a formação inicial.',
      'O líder (👑) define a liga, o tamanho do time (5 ou 11), o campeonato e as opções da sala.',
      'Todo mundo marca “Estou pronto” e o líder começa o leilão.',
    ],
  ],
  [
    '2',
    'Leilão',
    [
      'Depois de uma contagem de 5 segundos, os jogadores aparecem um por vez, com foto, escudo do clube, nota e as posições em que rendem 100%.',
      'Cada técnico tem R$ 100. Dê lances com +1, +5, +10, Tudo ou Outro valor. No computador: teclas 1, 2, 3, T e P.',
      'Cada jogador fica 10 segundos em leilão, e todo lance garante pelo menos 3 segundos no relógio.',
      '“Passar” desiste daquele jogador de vez. Guarde R$ 1 para cada vaga vazia.',
      'Você só dá lance em quem tem vaga livre onde rende bem no seu campo.',
    ],
  ],
  [
    '3',
    'É SEU!',
    [
      'Quem arremata vê “É SEU!” e escolhe a vaga do jogador no campo, nas vagas douradas.',
      'O leilão só continua depois da escalação (ou em 15 segundos, aí ele vai para a melhor vaga).',
    ],
  ],
  [
    '4',
    'Escalação',
    [
      'Vagas que sobraram são preenchidas de graça com quem não foi vendido.',
      'Troque jogadores de vaga, mude a formação e escolha postura e estilo de jogo.',
      'Fora da posição o jogador rende menos: vaga vizinha 90%, longe 50%. No time de 5 vale o setor (defesa, meio, ataque). Goleiro só no gol.',
    ],
  ],
  [
    '5',
    'Campeonato',
    [
      'Pontos corridos, mata-mata ou os dois. Todos os jogos da rodada acontecem ao mesmo tempo, minuto a minuto (cada jogo dura cerca de 1 min e 20 s).',
      'Assista ao seu jogo no campo: os jogadores dos dois times aparecem com a bola, os lances e a narração. Toque em outro jogo da rodada para assistir a ele.',
      'Mude a postura (Atacar, Equilibrado, Defender, Pressão total), o estilo e a formação durante o jogo.',
      'Empate vale 1 ponto na liga. No mata-mata, empate vai para os pênaltis (3 ou 5 cobranças e depois alternadas).',
    ],
  ],
];

export default function ComoJogar({ open = false }: { open?: boolean }) {
  return (
    <details className="card p-4" open={open}>
      <summary className="h-display cursor-pointer text-2xl">Como jogar: passo a passo</summary>
      <ol className="mt-3 space-y-3">
        {STEPS.map(([n, title, items]) => (
          <li key={n} className="flex gap-3">
            <span className="h-display grid size-9 shrink-0 place-items-center rounded-lg bg-neon text-xl text-black">{n}</span>
            <div>
              <b>{title}</b>
              <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-sm text-mute">
                {items.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-dim">
        Regras de conduta: chat com até 120 caracteres, sem links e sem telefone. Parado 3 minutos no leilão, um bot assume seu time; se cair por 2 minutos, também. O líder pode silenciar no chat e remover técnicos antes do jogo começar.
      </p>
    </details>
  );
}
