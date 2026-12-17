-- =============================================================================================
-- 0004_members_ratings.sql — Membros, participação na modalidade, notas e auditoria (T019)
-- Referências: data-model.md (memberships, member_modality_profiles, ratings, rating_changes),
-- princípio V (avaliações transparentes e auditáveis), FR-024, FR-028, FR-029a, FR-037.
-- =============================================================================================

-- ---------------------------------------------------------------------------------------------
-- memberships — Vínculo conta ↔ grupo
--
-- Nunca é apagado ao sair/ser removido: vira `inactive` (FR-037). Voltar ao grupo REATIVA a mesma
-- linha (FR-015). Escrita só por RPC (convite, sair, remover, promover — T024 e seguintes).
-- Invariante "≥ 1 organizador ativo por grupo" é garantida por gatilho na migração 0010 (T025).
--
-- Transições:  (convite aceito) → active ─sair→ inactive(left) ─link válido→ active
--                                    ├─remover→ inactive(removed) ─convite direto→ active
--                                    └─conta excluída→ inactive(account_deleted) (definitivo)
-- ---------------------------------------------------------------------------------------------

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  profile_id uuid not null references public.profiles (id),
  role public.member_role not null default 'player',
  status public.member_status not null default 'active',
  inactive_reason public.inactive_reason,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint memberships_group_profile_key unique (group_id, profile_id),
  -- Ativo: sem motivo de inatividade nem data de saída.
  constraint memberships_active_clean check (
    status <> 'active' or (inactive_reason is null and left_at is null)
  ),
  -- Inativo: motivo e data de saída obrigatórios (o motivo decide se pode voltar por link — FR-018).
  constraint memberships_inactive_has_reason check (
    status <> 'inactive' or (inactive_reason is not null and left_at is not null)
  )
);

create index memberships_profile_id_idx on public.memberships (profile_id);

comment on table public.memberships is
  'Vínculo conta ↔ grupo (data-model: memberships). Inativo é preservado (FR-037).';

alter table public.memberships enable row level security;

-- ---------------------------------------------------------------------------------------------
-- member_modality_profiles — Participação do membro numa modalidade do grupo (FR-024)
-- Preservada quando o membro fica inativo (FR-037).
-- ---------------------------------------------------------------------------------------------

create table public.member_modality_profiles (
  id uuid primary key default gen_random_uuid(),
  membership_id uuid not null references public.memberships (id) on delete cascade,
  group_modality_id uuid not null references public.group_modalities (id) on delete cascade,
  position text not null, -- posição avaliada; o valor vem da configuração (MVP: "linha")
  -- "Não avaliado" (FR-028): membro novo ou atributo novo começam com a nota padrão e esta marca.
  is_unrated boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint member_modality_profiles_membership_modality_key unique (membership_id, group_modality_id),
  constraint member_modality_profiles_position_not_blank check (char_length(btrim(position)) >= 1)
);

create index member_modality_profiles_group_modality_id_idx
  on public.member_modality_profiles (group_modality_id);

comment on table public.member_modality_profiles is
  'Participação do membro na modalidade do grupo (data-model: member_modality_profiles).';

alter table public.member_modality_profiles enable row level security;

-- Integridade entre grupos: o membro e a modalidade precisam ser do MESMO grupo.
-- Erro de programação (não é falha prevista do usuário), por isso SEM o prefixo "chama:".
create function public.check_member_modality_profile_group()
returns trigger
language plpgsql
security definer -- consulta outras tabelas independentemente das permissões de quem grava
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.memberships m
    join public.group_modalities gm on gm.group_id = m.group_id
    where m.id = new.membership_id and gm.id = new.group_modality_id
  ) then
    raise exception 'member_modality_profile links a membership and a group modality of different groups';
  end if;
  return new;
end;
$$;

create trigger member_modality_profiles_same_group
  before insert or update of membership_id, group_modality_id on public.member_modality_profiles
  for each row execute function public.check_member_modality_profile_group();

-- ---------------------------------------------------------------------------------------------
-- ratings — Nota de um atributo (princípio V: vale a mais recente; visível a todos os membros)
--
-- Única por (participação, atributo). Sempre inteira e dentro da escala da modalidade (FR-029a),
-- garantido pelo gatilho abaixo. Criada com a nota padrão (default_rating(), 0001_base.sql).
-- Excluir o atributo apaga as notas dele (FR-027). Cada mudança é registrada em rating_changes
-- por gatilho (T026).
-- ---------------------------------------------------------------------------------------------

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  member_modality_profile_id uuid not null
    references public.member_modality_profiles (id) on delete cascade,
  attribute_id uuid not null references public.group_modality_attributes (id) on delete cascade,
  value integer not null,
  -- Quem deu a nota; nulo quando foi o sistema (nota padrão, conversão de escala).
  updated_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint ratings_profile_attribute_key unique (member_modality_profile_id, attribute_id)
);

create index ratings_attribute_id_idx on public.ratings (attribute_id);

comment on table public.ratings is
  'Nota por atributo (data-model: ratings). Inteira e dentro da escala (FR-029a).';

alter table public.ratings enable row level security;

-- Nota dentro da escala e atributo da mesma modalidade da participação.
create function public.check_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_min integer;
  v_max integer;
begin
  select gm.scale_min, gm.scale_max
    into v_min, v_max
  from public.member_modality_profiles mmp
  join public.group_modality_attributes a on a.group_modality_id = mmp.group_modality_id
  join public.group_modalities gm on gm.id = mmp.group_modality_id
  where mmp.id = new.member_modality_profile_id and a.id = new.attribute_id;

  -- Atributo de outra modalidade: erro de programação (sem o prefixo "chama:").
  if not found then
    raise exception 'rating attribute does not belong to the member modality profile''s modality';
  end if;

  -- Fora da escala: falha prevista, no formato do tradutor de erros (src/data/supabase/errors.ts).
  if new.value < v_min or new.value > v_max then
    raise exception 'chama:VALIDATION_FAILED'
      using detail = json_build_object(
        'issues', json_build_array(json_build_object('field', 'value', 'reason', 'out_of_scale'))
      )::text;
  end if;

  return new;
end;
$$;

create trigger ratings_check
  before insert or update of value, attribute_id, member_modality_profile_id on public.ratings
  for each row execute function public.check_rating();

-- ---------------------------------------------------------------------------------------------
-- rating_changes — Auditoria de notas (princípio V, research R13)
--
-- Somente inserção, gravada por gatilho (T026); somente leitura para membros (T024).
-- `rating_id` SEM chave estrangeira: o histórico sobrevive à exclusão do atributo (e da nota).
-- Já a participação TEM chave estrangeira em cascata: excluir o grupo ou a modalidade apaga todo o
-- histórico junto (FR-034).
-- ---------------------------------------------------------------------------------------------

create table public.rating_changes (
  id uuid primary key default gen_random_uuid(),
  rating_id uuid,
  member_modality_profile_id uuid not null
    references public.member_modality_profiles (id) on delete cascade,
  attribute_key text not null,
  old_value integer,
  new_value integer,
  changed_by uuid references public.profiles (id), -- nulo = sistema
  reason public.rating_change_reason not null,
  changed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index rating_changes_profile_changed_at_idx
  on public.rating_changes (member_modality_profile_id, changed_at);

comment on table public.rating_changes is
  'Auditoria de notas (data-model: rating_changes). Só inserção, por gatilho (T026).';

alter table public.rating_changes enable row level security;
