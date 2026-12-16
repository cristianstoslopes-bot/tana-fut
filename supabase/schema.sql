-- TANA FUT · esquema do Supabase (Postgres)
-- Rode no SQL Editor do seu projeto Supabase. Depois defina no site:
--   NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY

-- Ranking global ---------------------------------------------------------
create table if not exists public.scores (
  id bigint generated always as identity primary key,
  player_id text not null check (char_length(player_id) between 4 and 40),
  nick text not null check (char_length(nick) between 3 and 20),
  game text not null check (char_length(game) between 2 and 40),
  score integer not null check (score between 0 and 5000),
  daily boolean not null default false,
  day date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists scores_rank_idx on public.scores (game, created_at desc, score desc);
create index if not exists scores_score_idx on public.scores (score desc);

alter table public.scores enable row level security;
create policy "scores: leitura pública" on public.scores for select using (true);
create policy "scores: inserir" on public.scores for insert with check (true);
-- Sem update/delete pelo público.

-- Um envio por jogador/jogo/dia no modo diário (evita farmar o ranking diário)
create unique index if not exists scores_daily_once on public.scores (player_id, game, day) where daily;

-- Denúncias de conteúdo --------------------------------------------------
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  target text not null check (char_length(target) <= 200),
  reason text not null check (char_length(reason) between 5 and 500),
  status text not null default 'aberta' check (status in ('aberta', 'resolvida')),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
create policy "reports: qualquer um envia" on public.reports for insert with check (true);
-- Leitura só para administradores autenticados (crie o usuário em Auth e marque app_metadata.role = 'admin')
create policy "reports: admin lê" on public.reports for select using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "reports: admin atualiza" on public.reports for update using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Conteúdo editável (opcional, para migrar o banco local para o Postgres) -----
create table if not exists public.players (
  id text primary key,            -- QID da Wikidata ou id próprio
  data jsonb not null,            -- mesmo formato de public/data/players.json
  hidden boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.players enable row level security;
create policy "players: leitura pública" on public.players for select using (not hidden);
create policy "players: admin escreve" on public.players for all using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create table if not exists public.questions (
  id bigint generated always as identity primary key,
  q text not null,
  options text[] not null check (array_length(options, 1) = 4),
  answer text not null,
  explain text,
  level smallint not null default 2 check (level between 1 and 3),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.questions enable row level security;
create policy "questions: leitura pública" on public.questions for select using (active);
create policy "questions: admin escreve" on public.questions for all using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Salas multiplayer: usam Supabase Realtime (broadcast), não precisam de tabela.
-- Em Project Settings > Realtime, deixe o Realtime habilitado.
