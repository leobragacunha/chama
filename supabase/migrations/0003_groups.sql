-- =============================================================================================
-- 0003_groups.sql — Grupos e a configuração da modalidade de cada grupo (T018)
-- Referências: data-model.md (groups, group_modalities, group_modality_attributes), R10.
--
-- Princípio II: nada de futsal aqui. Escala, nota padrão, atributos e parâmetros de partida são
-- DADOS configuráveis por grupo; o futsal entra apenas como semente do catálogo (T027).
-- =============================================================================================

-- ---------------------------------------------------------------------------------------------
-- groups — Grupo (privado: sem nenhuma forma de listagem para não membros — FR-011, FR-023)
-- Exclusão física em cascata, apenas via pedido de exclusão concluído (FR-034, T020/US11).
-- ---------------------------------------------------------------------------------------------

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  -- Perfis nunca são apagados fisicamente (só anonimizados — R9), então a referência é segura.
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint groups_name_length check (char_length(btrim(name)) between 1 and 60), -- FR-007
  constraint groups_description_length check (
    description is null or char_length(description) <= 280
  )
);

create index groups_created_by_idx on public.groups (created_by);

comment on table public.groups is 'Grupo (data-model: groups). Privado: só membros ativos leem (RLS, T024).';

alter table public.groups enable row level security;

-- ---------------------------------------------------------------------------------------------
-- group_modalities — A modalidade DENTRO de um grupo, com a configuração própria do grupo
-- Criada copiando modalities.default_config (FR-025). Mudar a configuração de um grupo nunca
-- afeta outro grupo.
-- ---------------------------------------------------------------------------------------------

create table public.group_modalities (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  modality_id uuid not null references public.modalities (id),

  -- Escala de notas (FR-029, FR-029a): notas são inteiros dentro de [scale_min, scale_max].
  scale_min integer not null,
  scale_max integer not null,
  -- Nota padrão em % da escala (FR-028). Calculada por default_rating() (0001_base.sql).
  default_rating_pct numeric(5, 2) not null default 60,

  usual_location text,
  usual_schedule text, -- texto livre no MVP (ex.: "quartas, 20h")

  -- Parâmetros de partida (times, jogadores por time, vagas, goleiros...). O formato é definido
  -- pela modalidade e validado pelo esquema do domínio (T033); aqui, só "é um objeto JSON".
  settings jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- No MVP o app permite exatamente 1 modalidade por grupo (FR-008); a tabela já suporta várias.
  constraint group_modalities_group_modality_key unique (group_id, modality_id),
  constraint group_modalities_scale_order check (scale_min < scale_max),
  constraint group_modalities_default_pct_range check (default_rating_pct between 0 and 100),
  constraint group_modalities_settings_object check (jsonb_typeof(settings) = 'object')
);

create index group_modalities_modality_id_idx on public.group_modalities (modality_id);

comment on table public.group_modalities is
  'Configuração da modalidade de um grupo (data-model: group_modalities). Copiada do catálogo.';

alter table public.group_modalities enable row level security;

-- ---------------------------------------------------------------------------------------------
-- group_modality_attributes — Atributos avaliados na modalidade do grupo
-- Excluir um atributo apaga as notas dele (FR-027, cascata definida na tabela ratings — T019).
-- Recriar um atributo com o mesmo nome gera um NOVO id (caso-limite da spec).
-- ---------------------------------------------------------------------------------------------

create table public.group_modality_attributes (
  id uuid primary key default gen_random_uuid(),
  group_modality_id uuid not null references public.group_modalities (id) on delete cascade,
  key text not null, -- identificador técnico, ex.: "passe"
  label text not null, -- exibido na interface em pt-BR, ex.: "Passe"
  weight numeric(6, 3) not null,
  position text not null, -- posição avaliada; o valor vem da configuração (MVP: "linha")
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint group_modality_attributes_key_unique unique (group_modality_id, key),
  constraint group_modality_attributes_key_format check (key ~ '^[a-z0-9_]{1,40}$'),
  constraint group_modality_attributes_label_length check (
    char_length(btrim(label)) between 1 and 60
  ),
  constraint group_modality_attributes_weight_positive check (weight > 0),
  constraint group_modality_attributes_position_not_blank check (char_length(btrim(position)) >= 1)
);

comment on table public.group_modality_attributes is
  'Atributos avaliados da modalidade do grupo (data-model: group_modality_attributes).';

alter table public.group_modality_attributes enable row level security;
