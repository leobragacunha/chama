-- =============================================================================================
-- 0005_invites_deletions.sql — Convites (link e direto) e pedidos de exclusão (T020)
-- Referências: data-model.md (invite_links, direct_invites, deletion_requests,
-- deletion_request_responses), research R8 e R12, FR-013 a FR-018, FR-031 a FR-035.
-- =============================================================================================

-- ---------------------------------------------------------------------------------------------
-- Chaves de apoio para integridade entre grupos
-- Permitem chaves estrangeiras COMPOSTAS (id + group_id): "esta modalidade/este membro pertence
-- a ESTE grupo", garantido de forma declarativa pelo banco.
-- ---------------------------------------------------------------------------------------------

alter table public.group_modalities
  add constraint group_modalities_id_group_key unique (id, group_id);
alter table public.memberships
  add constraint memberships_id_group_key unique (id, group_id);

-- ---------------------------------------------------------------------------------------------
-- invite_links — Link de convite (FR-013): revogável, não expira, vários por grupo.
-- Somente inserção (a revogação preenche revoked_at). Gerado pela RPC da T061.
-- ---------------------------------------------------------------------------------------------

create table public.invite_links (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  token text not null,
  created_by uuid not null references public.profiles (id),
  revoked_at timestamptz, -- revogado = preenchido
  created_at timestamptz not null default now(),

  constraint invite_links_token_key unique (token),
  -- Alta entropia (R8): base62 com 22+ caracteres ≈ 128+ bits. Impossível de adivinhar.
  constraint invite_links_token_format check (token ~ '^[A-Za-z0-9]{22,64}$')
);

create index invite_links_group_id_idx on public.invite_links (group_id);

comment on table public.invite_links is
  'Link de convite (data-model: invite_links). Token de alta entropia; revogável (FR-013).';

alter table public.invite_links enable row level security;

-- ---------------------------------------------------------------------------------------------
-- direct_invites — Convite direto para uma conta existente, com papel definido (FR-017)
-- Aceitar desfaz o bloqueio de removido (FR-018). Aparece só dentro do app (sem e-mail no MVP).
-- ---------------------------------------------------------------------------------------------

create table public.direct_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  invitee_profile_id uuid not null references public.profiles (id),
  role public.member_role not null,
  invited_by uuid not null references public.profiles (id),
  status public.invite_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- No máximo UM convite pendente por pessoa e grupo. Índice único PARCIAL: só vale entre os
-- pendentes; recusados/cancelados/aceitos ficam no histórico sem bloquear um convite novo.
create unique index direct_invites_one_pending_idx
  on public.direct_invites (group_id, invitee_profile_id)
  where status = 'pending';

create index direct_invites_invitee_idx on public.direct_invites (invitee_profile_id);

comment on table public.direct_invites is
  'Convite direto (data-model: direct_invites). No máximo um pendente por pessoa e grupo.';

alter table public.direct_invites enable row level security;

-- ---------------------------------------------------------------------------------------------
-- deletion_requests — Pedido de exclusão da modalidade do grupo ou do próprio grupo (FR-031)
-- Conclui quando todos os organizadores ativos ATUAIS confirmam; uma recusa cancela (FR-032, R12).
-- ---------------------------------------------------------------------------------------------

create table public.deletion_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  target public.deletion_target not null,
  group_modality_id uuid,
  requested_by uuid not null,
  status public.deletion_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Alvo "modalidade" exige a modalidade; alvo "grupo" não pode ter modalidade.
  constraint deletion_requests_target_modality check (
    (target = 'group_modality' and group_modality_id is not null)
    or (target = 'group' and group_modality_id is null)
  ),
  -- A modalidade precisa ser DESTE grupo (chave composta; nula quando o alvo é o grupo).
  constraint deletion_requests_group_modality_fkey
    foreign key (group_modality_id, group_id)
    references public.group_modalities (id, group_id) on delete cascade,
  -- Quem pede precisa ser membro DESTE grupo.
  constraint deletion_requests_requested_by_fkey
    foreign key (requested_by, group_id)
    references public.memberships (id, group_id) on delete cascade
);

-- No máximo UM pedido pendente por alvo (índices únicos parciais).
-- ATENÇÃO: estes nomes são traduzidos para DELETION_PENDING em src/data/supabase/errors.ts.
create unique index deletion_requests_one_pending_group_idx
  on public.deletion_requests (group_id)
  where status = 'pending' and target = 'group';
create unique index deletion_requests_one_pending_modality_idx
  on public.deletion_requests (group_modality_id)
  where status = 'pending' and target = 'group_modality';

create index deletion_requests_group_id_idx on public.deletion_requests (group_id);
create index deletion_requests_requested_by_idx on public.deletion_requests (requested_by);

comment on table public.deletion_requests is
  'Pedido de exclusão (data-model: deletion_requests). Um pendente por alvo (FR-032).';

alter table public.deletion_requests enable row level security;

-- ---------------------------------------------------------------------------------------------
-- deletion_request_responses — Resposta de cada organizador (somente inserção)
-- Quem solicita recebe "confirm" automaticamente (RPC da US10/US11).
-- ---------------------------------------------------------------------------------------------

create table public.deletion_request_responses (
  id uuid primary key default gen_random_uuid(),
  deletion_request_id uuid not null references public.deletion_requests (id) on delete cascade,
  membership_id uuid not null references public.memberships (id) on delete cascade,
  decision public.deletion_decision not null,
  created_at timestamptz not null default now(),

  constraint deletion_request_responses_request_membership_key
    unique (deletion_request_id, membership_id)
);

create index deletion_request_responses_membership_idx
  on public.deletion_request_responses (membership_id);

comment on table public.deletion_request_responses is
  'Respostas aos pedidos de exclusão (data-model: deletion_request_responses).';

alter table public.deletion_request_responses enable row level security;

-- Quem responde precisa ser membro do MESMO grupo do pedido.
-- Erro de programação (não é falha prevista do usuário), por isso SEM o prefixo "chama:".
create function public.check_deletion_response_group()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.deletion_requests r
    join public.memberships m on m.group_id = r.group_id
    where r.id = new.deletion_request_id and m.id = new.membership_id
  ) then
    raise exception 'deletion response membership belongs to another group';
  end if;
  return new;
end;
$$;

create trigger deletion_request_responses_same_group
  before insert or update of deletion_request_id, membership_id
  on public.deletion_request_responses
  for each row execute function public.check_deletion_response_group();
