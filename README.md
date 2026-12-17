# TANA FUT

Plataforma de jogos e quizzes de futebol em português: 26 jogos solo e em grupo, Leilão TANA (R$ 100 por técnico, até 16, com campeonato simulado), 3 modos multiplayer com sala privada, desafio diário, ranking, perfil com XP e medalhas, bibliotecas de jogadores e clubes, e painel admin.

Next.js 16 (App Router) + React 19 + TypeScript + Tailwind 4. Supabase é opcional: ranking global, salas entre aparelhos e denúncias online.

## Rodar

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # produção
```

Não é preciso configurar nada para jogar. Sem Supabase, o progresso fica no navegador e as salas funcionam entre abas do mesmo navegador.

## O que está pronto

| Área | Situação |
|---|---|
| 25 jogos solo/em grupo (Quem é o Craque?, Campo Minado, Lista Completa, Pressão Alta, Temperatura, Corrente, Impostor, Raridade, Craquele, Escalação Perdida, Trajetória, Bingo da Bola, Conexões, Quiz do Jogador, Quem Sou Eu?, Quem é na Foto?, Clube Misterioso, Jogo da Velha (Box2Box, contra o computador, passe e jogue e online), Mais ou Menos, Trivia TANA, Que Seleção?, Mercado da Bola, Ordem Certa, Super Draft, Conhecimento Geral) | Funcionando, com modo treino e (nos diários) Desafio do Dia igual para todos; botão “Desafiar amigo” gera link com a mesma partida |
| Multiplayer: Quiz em Grupo (até 8), Duelo X1, Draft em Grupo (2–6) | Sala com código, link de convite, timer, placar ao vivo, revanche, histórico. Online entre aparelhos **só com Supabase**; sem ele, entre abas do mesmo navegador |
| Perfil visitante | Apelido, XP/níveis, 14 medalhas, recordes, histórico, sequência diária, exportar/importar |
| Ranking | Pessoal por dia/semana/mês/geral (local). Global **só com Supabase** |
| Jogadores e clubes | Busca, filtros, perfil com carreira, prêmios, foto com crédito e licença |
| Admin `/admin` | Login por senha (cookie HttpOnly assinado), estatísticas, edição de jogadores e fotos (exige licença livre), importação CSV com validação, denúncias, desafios, status das integrações |

## Dados e fotos

- **Jogadores e clubes:** Wikidata (licença CC0). O banco tem cerca de 2.150 jogadores famosos e dos elencos atuais dos principais clubes (Brasil, Europa, Argentina, Arábia, MLS).
- **Fotos:** Wikimedia Commons, somente arquivos com licença livre. Autor, licença e link ficam em `credit` de cada jogador e aparecem no perfil. Sem foto livre, aparecem as iniciais; nunca uma foto de outra pessoa.
- **Escudos:** Commons, só com licença livre. Muitos escudos são marcas sem licença livre e por isso não aparecem.
- **Transfermarkt não é usado.** Os termos do site proíbem copiar os dados. Para valores de mercado, contrate uma API licenciada e implemente `lib/server/sportsApi.ts`.
- Clubes atuais refletem a Wikidata no dia em que o banco foi gerado (`generatedAt` em `public/data/players.json`). Transferências recentes podem ainda não estar lá.

### Atualizar o banco

Os scripts estão em `scripts/` (Python 3, sem dependências):

```bash
# 1) baixar dados da Wikidata: gera raw.json (veja o cabeçalho de cada script)
# 2) fotos com licença livre + créditos
python3 scripts/fetch_photos.py raw.json public/img/p credits.json
# 3) escudos + metadados dos clubes
python3 scripts/fetch_crests.py clubmeta_raw.json public/img/c clubmeta.json
# 4) montar o banco usado pelo site
python3 scripts/build_data.py public/data/players.json credits.json clubmeta.json raw.json [raw_extra.json]
```

O serviço de consulta da Wikidata limita o ritmo (cerca de 1 consulta por minuto), e as miniaturas da Commons também. Os scripts esperam e tentam de novo.

## Supabase (ranking global, salas online e denúncias)

1. Crie um projeto em supabase.com.
2. No SQL Editor, rode `supabase/schema.sql`.
3. Copie `.env.example` para `.env.local` e preencha `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Reinicie. As telas de ranking e multiplayer passam a usar o modo online sozinhas.

Login com conta (para sincronizar o progresso entre aparelhos) ainda **não** foi implementado. O perfil já tem um `id` estável, pronto para ser ligado ao Supabase Auth.

## Admin

Defina `ADMIN_PASSWORD` (e opcionalmente `ADMIN_SECRET`) e acesse `/admin`. As edições ficam no navegador do admin. Para publicar para todos, use **Exportar players.json** e substitua `public/data/players.json`.

## Estrutura

```
app/                 páginas (App Router) e rotas /api/admin
components/games/    um componente por jogo + index.ts (slug → componente)
components/mp/       salas multiplayer
lib/                 dados, perfil, critérios, perguntas, trivia, escalações, realtime, supabase
scripts/             geração do banco a partir da Wikidata/Commons
public/data/         players.json (jogadores + clubes)
public/img/p, img/c  fotos e escudos baixados (licença livre)
supabase/schema.sql  tabelas e políticas RLS
```

## Limitações conhecidas

- No multiplayer, o anfitrião é quem controla a partida. Se ele sair, a sala acaba.
- Sem servidor de jogo, o anfitrião sabe as respostas antes dos outros. Isso basta para jogar entre amigos, mas não serve para competição com prêmio.
- Índice TANA (força no draft) vem da relevância na Wikipédia e dos prêmios. Não é nota oficial.

## Leilão TANA (/leilao)

- Salas de 2 a 16 técnicos, com bots; R$ 100 por técnico, 10 s por lance (cada lance zera o relógio).
- Ligas: Brasileirão, Futebol Europeu, Os Maiores, Seleções, Américas (montadas a partir do banco).
- Time de 5 ou 11 com vagas por posição; campeonato em pontos corridos, mata-mata ou os dois (4 melhores vão à semifinal).
- Partidas simuladas pela força (Índice TANA), química e postura escolhida a cada rodada.
- "Salas abertas agora" usa um canal do Supabase Realtime; sem Supabase, só funciona entre abas do mesmo navegador.

## Imagens

- Fotos de jogadores: só da Wikimedia Commons com licença livre, com autor e licença no perfil.
- Quem não tem foto livre aparece com uma camisa desenhada nas cores oficiais do clube (Wikidata P6364). Fotos oficiais dos clubes não são usadas: têm direitos autorais.
- Fotos com fundo branco (`public/img/pf`): recorte automático (rembg) das fotos livres da Commons. As licenças livres permitem obra derivada; o perfil do jogador avisa “Fundo removido pelo TANA FUT”. Facepacks do Football Manager e fotos da CBF ou dos clubes não são usados: têm direitos autorais.
- Escudos (`public/img/c`): só os que a Commons publica com licença livre, sempre sobre fundo branco. Clube sem escudo livre aparece com a camisa nas cores dele.
- Bandeiras: pacote flag-icons (licença MIT), em `public/img/flags`.

## Publicidade

Espaços "Anuncie aqui" levam a `/anuncie`. Defina `NEXT_PUBLIC_ADS_CONTACT` (e-mail ou link de WhatsApp) na Vercel para mostrar o botão de contato.
