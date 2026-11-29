-- =============================================================================================
-- 0002_accounts_catalog.sql — Contas (profiles) e catálogo de modalidades (T017)
-- Referências: data-model.md (profiles, modalities), research R6, R9, R10.
-- =============================================================================================

-- ---------------------------------------------------------------------------------------------
-- profiles — Conta do usuário no Chama
--
-- Liga-se a auth.users (conta de login do Supabase). Na exclusão de conta (FR-036, R9), os dados
-- pessoais são apagados e `deleted_at` é preenchido; a linha continua existindo para o histórico
-- mostrar "usuário removido".
-- ---------------------------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key default gen_random_uuid(),

  -- Conta de login. ON DELETE SET NULL: apagar o usuário do Auth não apaga o perfil (histórico).
  auth_user_id uuid references auth.users (id) on delete set null,

  name text,
  email extensions.citext,
  username extensions.citext,
  avatar_path text,
  deleted_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint profiles_auth_user_id_key unique (auth_user_id),

  -- ATENÇÃO: estes dois nomes são usados pelo tradutor de erros (src/data/supabase/errors.ts)
  -- para transformar a violação em EMAIL_TAKEN / USERNAME_TAKEN. Não renomeie sem atualizá-lo.
  constraint profiles_email_key unique (email),
  constraint profiles_username_key unique (username),

  -- Nome: 1–80 caracteres, sem ser só espaços (FR-001).
  constraint profiles_name_length check (
    name is null or (char_length(btrim(name)) >= 1 and char_length(name) <= 80)
  ),

  -- Nome de usuário: 3–30 caracteres entre a–z, 0–9, "_" e "." (logo, nunca contém "@", o que
  -- permite ao login distinguir e-mail de nome de usuário — R6). A conferência é feita sobre o
  -- texto comum (::text) para exigir minúsculas: o citext compararia sem diferenciar caixa.
  constraint profiles_username_format check (
    username is null or username::text ~ '^[a-z0-9_.]{3,30}$'
  ),

  -- Conta ativa: nome e e-mail obrigatórios. Conta excluída: dados pessoais OBRIGATORIAMENTE
  -- apagados (LGPD, R9). Assim a anonimização nunca fica pela metade.
  constraint profiles_active_or_anonymized check (
    (deleted_at is null and name is not null and email is not null)
    or (deleted_at is not null and name is null and email is null
        and username is null and avatar_path is null)
  )
);

comment on table public.profiles is
  'Conta do usuário no Chama (data-model: profiles). E-mail visível só ao dono (RLS, T024).';
comment on column public.profiles.deleted_at is
  'Preenchido na exclusão de conta; a interface mostra "usuário removido" (FR-036).';

-- RLS ligado desde a criação: sem nenhuma política, NINGUÉM lê nem escreve pela API.
-- As políticas de acesso são criadas na migração 0009 (T024). Seguro por padrão.
alter table public.profiles enable row level security;

-- ---------------------------------------------------------------------------------------------
-- modalities — Catálogo de modalidades do sistema (princípio II, R10)
--
-- Alterado SOMENTE por migração (sem updated_at). Cada grupo copia `default_config` para a sua
-- própria configuração ao ser criado (FR-025). Futsal é inserido como dado na migração 0012 (T027).
-- ---------------------------------------------------------------------------------------------

create table public.modalities (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  name text not null,
  default_config jsonb not null,
  -- Só modalidades disponíveis aparecem na criação de grupo (FR-008). Novas entram desligadas.
  is_available boolean not null default false,
  created_at timestamptz not null default now(),

  constraint modalities_key_key unique (key),
  -- Chave técnica estável, ex.: "futsal", "volei_praia".
  constraint modalities_key_format check (key ~ '^[a-z0-9_]{1,40}$'),
  constraint modalities_name_length check (char_length(btrim(name)) between 1 and 60),
  -- O conteúdo da configuração é validado pelo esquema do domínio (T033, conferido na T035);
  -- aqui o banco garante apenas que é um objeto JSON.
  constraint modalities_default_config_object check (jsonb_typeof(default_config) = 'object')
);

comment on table public.modalities is
  'Catálogo de modalidades (data-model: modalities). Alterado só por migração.';

alter table public.modalities enable row level security;
