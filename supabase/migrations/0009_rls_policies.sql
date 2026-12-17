-- =============================================================================================
-- 0009_rls_policies.sql — Regras de acesso (RLS) de todas as tabelas (T024)
-- Referência: data-model.md, "Regras de acesso (RLS) — resumo"; constituição, princípio V;
-- FR-006, FR-011, FR-023 (não membros não veem nada do grupo).
--
-- Como o acesso é decidido (duas camadas):
--   1. PRIVILÉGIOS (grant/revoke): QUAIS operações e colunas cada papel da API pode usar.
--      Tudo é retirado e só o necessário é devolvido. Assim, "escrita só por RPC" é uma regra do
--      banco, não uma convenção.
--   2. POLÍTICAS (RLS): QUAIS LINHAS cada pessoa enxerga ou altera, usando as funções de
--      0008_rls_helpers.sql (sou membro ativo? sou organizador?).
--
-- Papéis da API: `anon` (sem login) e `authenticated` (logado). `service_role` (chave secreta) e
-- as funções SECURITY DEFINER (RPCs, gatilhos) não passam por aqui.
--
-- Escritas diretas permitidas (o resto passa por RPC, nas histórias de usuário):
--   - profiles: a própria pessoa edita name, username, avatar_path (FR-006);
--   - groups: organizador edita name, description;
--   - ratings: organizador edita value (princípio V; auditoria por gatilho na T026).
--
-- ATENÇÃO para migrações futuras: tabela NOVA no esquema public recebe de novo os privilégios
-- padrão do Supabase. Toda migração que cria tabela deve revogá-los e criar as políticas dela
-- (conferido na revisão de segurança, T118).
-- =============================================================================================

-- ---------------------------------------------------------------------------------------------
-- 1) Privilégios: retira tudo dos papéis da API...
-- ---------------------------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;

-- ...e devolve apenas leitura às tabelas que um usuário logado pode consultar (as LINHAS que ele
-- vê são decididas pelas políticas abaixo). `anon` não lê nenhuma tabela: usa só RPCs.
grant select on
  public.modalities,
  public.groups,
  public.group_modalities,
  public.group_modality_attributes,
  public.memberships,
  public.member_modality_profiles,
  public.ratings,
  public.rating_changes,
  public.invite_links,
  public.direct_invites,
  public.deletion_requests,
  public.deletion_request_responses
to authenticated;

-- profiles: só as colunas públicas. `email` e `auth_user_id` NUNCA saem pela API — nem o próprio
-- e-mail (que o app obtém da sessão do Auth). Garante "e-mail de outros membros nunca exposto".
grant select (id, name, username, avatar_path, deleted_at, created_at, updated_at)
  on public.profiles to authenticated;

-- Escritas diretas permitidas, coluna por coluna:
grant update (name, username, avatar_path) on public.profiles to authenticated;
grant update (name, description) on public.groups to authenticated;
grant update (value) on public.ratings to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 2) Funções de apoio (esquema private, não exposto pela API; ver 0008_rls_helpers.sql)
-- ---------------------------------------------------------------------------------------------

-- Esta pessoa divide algum grupo comigo, em que EU sou membro ativo? (FR-022)
-- Inclui ex-membros desse grupo, para o histórico continuar mostrando nomes.
create function private.shares_group_with(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships mine
    join public.memberships theirs on theirs.group_id = mine.group_id
    where mine.profile_id = private.current_profile_id()
      and mine.status = 'active'
      and theirs.profile_id = p_profile_id
  );
$$;

-- De qual grupo é esta modalidade do grupo?
create function private.group_id_of_group_modality(p_group_modality_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select gm.group_id from public.group_modalities gm where gm.id = p_group_modality_id;
$$;

-- De qual grupo é esta participação (member_modality_profile)?
create function private.group_id_of_member_modality_profile(p_mmp_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select gm.group_id
  from public.member_modality_profiles mmp
  join public.group_modalities gm on gm.id = mmp.group_modality_id
  where mmp.id = p_mmp_id;
$$;

-- De qual grupo é este pedido de exclusão?
create function private.group_id_of_deletion_request(p_request_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select r.group_id from public.deletion_requests r where r.id = p_request_id;
$$;

revoke execute on function private.shares_group_with(uuid) from public;
revoke execute on function private.group_id_of_group_modality(uuid) from public;
revoke execute on function private.group_id_of_member_modality_profile(uuid) from public;
revoke execute on function private.group_id_of_deletion_request(uuid) from public;
grant execute on function private.shares_group_with(uuid) to anon, authenticated;
grant execute on function private.group_id_of_group_modality(uuid) to anon, authenticated;
grant execute on function private.group_id_of_member_modality_profile(uuid) to anon, authenticated;
grant execute on function private.group_id_of_deletion_request(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 3) RLS ligado em TODAS as tabelas (já estava desde a criação; repetido aqui como garantia)
-- ---------------------------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.modalities enable row level security;
alter table public.groups enable row level security;
alter table public.group_modalities enable row level security;
alter table public.group_modality_attributes enable row level security;
alter table public.memberships enable row level security;
alter table public.member_modality_profiles enable row level security;
alter table public.ratings enable row level security;
alter table public.rating_changes enable row level security;
alter table public.invite_links enable row level security;
alter table public.direct_invites enable row level security;
alter table public.deletion_requests enable row level security;
alter table public.deletion_request_responses enable row level security;

-- ---------------------------------------------------------------------------------------------
-- 4) Políticas
-- Observação: `(select auth.uid())` em vez de `auth.uid()` faz o Postgres calcular o valor uma
-- vez por consulta, e não uma vez por linha (recomendação de desempenho do Supabase).
-- ---------------------------------------------------------------------------------------------

-- profiles — ler: o próprio perfil e o de quem divide um grupo comigo; editar: só o próprio
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (auth_user_id = (select auth.uid()));

create policy profiles_select_co_members on public.profiles
  for select to authenticated
  using (private.shares_group_with(id));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (auth_user_id = (select auth.uid()) and deleted_at is null)
  with check (auth_user_id = (select auth.uid()) and deleted_at is null);

-- modalities — catálogo: quem está logado vê as modalidades disponíveis (FR-008)
create policy modalities_select_available on public.modalities
  for select to authenticated
  using (is_available);

-- groups — ler: membros ativos (FR-023); editar nome/descrição: organizadores
create policy groups_select_members on public.groups
  for select to authenticated
  using (private.is_active_member(id));

create policy groups_update_organizers on public.groups
  for update to authenticated
  using (private.is_organizer(id))
  with check (private.is_organizer(id));

-- group_modalities e atributos — ler: membros ativos (escrita só por RPC, US9)
create policy group_modalities_select_members on public.group_modalities
  for select to authenticated
  using (private.is_active_member(group_id));

create policy group_modality_attributes_select_members on public.group_modality_attributes
  for select to authenticated
  using (private.is_active_member(private.group_id_of_group_modality(group_modality_id)));

-- memberships — ler: membros ativos do grupo (inclui ex-membros, para o histórico)
create policy memberships_select_members on public.memberships
  for select to authenticated
  using (private.is_active_member(group_id));

-- member_modality_profiles, ratings, rating_changes — ler: membros ativos do grupo
-- (notas são visíveis a todos os membros — princípio V)
create policy member_modality_profiles_select_members on public.member_modality_profiles
  for select to authenticated
  using (private.is_active_member(private.group_id_of_group_modality(group_modality_id)));

create policy ratings_select_members on public.ratings
  for select to authenticated
  using (private.is_active_member(private.group_id_of_member_modality_profile(member_modality_profile_id)));

-- Só organizadores alteram notas (princípio V). A auditoria é gravada por gatilho (T026).
create policy ratings_update_organizers on public.ratings
  for update to authenticated
  using (private.is_organizer(private.group_id_of_member_modality_profile(member_modality_profile_id)))
  with check (private.is_organizer(private.group_id_of_member_modality_profile(member_modality_profile_id)));

-- Histórico de notas: somente leitura (gravado apenas pelo gatilho da T026).
create policy rating_changes_select_members on public.rating_changes
  for select to authenticated
  using (private.is_active_member(private.group_id_of_member_modality_profile(member_modality_profile_id)));

-- invite_links — só organizadores (criar e revogar: RPC, US3)
create policy invite_links_select_organizers on public.invite_links
  for select to authenticated
  using (private.is_organizer(group_id));

-- direct_invites — ler: organizadores do grupo e a pessoa convidada (enviar e responder: RPC)
create policy direct_invites_select_organizers on public.direct_invites
  for select to authenticated
  using (private.is_organizer(group_id));

create policy direct_invites_select_invitee on public.direct_invites
  for select to authenticated
  using (invitee_profile_id = private.current_profile_id());

-- deletion_requests e respostas — só organizadores (pedir, responder, cancelar: RPC, US10/US11)
create policy deletion_requests_select_organizers on public.deletion_requests
  for select to authenticated
  using (private.is_organizer(group_id));

create policy deletion_request_responses_select_organizers on public.deletion_request_responses
  for select to authenticated
  using (private.is_organizer(private.group_id_of_deletion_request(deletion_request_id)));
