-- =============================================================================================
-- 0008_rls_helpers.sql — Funções auxiliares de segurança para as regras de acesso (T023)
--
-- Usadas pelas políticas de RLS (T024) e pelas RPCs para perguntar, sobre QUEM ESTÁ LOGADO:
--   private.current_profile_id()       → o id do meu perfil (ou nulo, se ninguém logado)
--   private.is_active_member(group_id) → sou membro ATIVO deste grupo?
--   private.is_organizer(group_id)     → sou ORGANIZADOR ativo deste grupo?
--
-- Por que SECURITY DEFINER: as funções leem `memberships`, que também terá RLS. Se rodassem com
-- as permissões de quem chama, a regra de leitura de `memberships` chamaria a função, que leria
-- `memberships`, que chamaria a regra... (recursão infinita). Com DEFINER, a leitura interna usa
-- o dono da função e não dispara o RLS.
--
-- Por que o esquema `private`: funções SECURITY DEFINER não devem ficar num esquema exposto pela
-- API (recomendação do Supabase). `private` não é publicado pelo PostgREST: ninguém chama estas
-- funções pela rede; só as políticas e as RPCs as usam.
-- =============================================================================================

create schema if not exists private;

comment on schema private is
  'Funções internas (não expostas pela API). Usadas por políticas de RLS e RPCs.';

-- Os papéis da API precisam "enxergar" o esquema para que as políticas consigam chamar as funções.
grant usage on schema private to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Meu perfil: traduz a conta de login (auth.uid()) para o perfil do Chama (profiles.id).
-- Nulo quando ninguém está logado ou quando a conta foi excluída (auth_user_id = nulo — R9).
-- ---------------------------------------------------------------------------------------------

create function private.current_profile_id()
returns uuid
language sql
stable -- mesmo resultado durante toda a consulta (o Postgres pode reaproveitar)
security definer
set search_path = ''
as $$
  select p.id
  from public.profiles p
  where p.auth_user_id = auth.uid()
    and p.deleted_at is null;
$$;

-- ---------------------------------------------------------------------------------------------
-- Sou membro ATIVO deste grupo? (FR-023: só membros ativos veem dados do grupo)
-- Membros inativos (saíram, foram removidos, conta excluída) respondem false.
-- ---------------------------------------------------------------------------------------------

create function private.is_active_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.group_id = p_group_id
      and m.profile_id = private.current_profile_id()
      and m.status = 'active'
  );
$$;

-- ---------------------------------------------------------------------------------------------
-- Sou ORGANIZADOR ativo deste grupo? (só organizadores convidam, configuram e pedem exclusões)
-- ---------------------------------------------------------------------------------------------

create function private.is_organizer(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.group_id = p_group_id
      and m.profile_id = private.current_profile_id()
      and m.status = 'active'
      and m.role = 'organizer'
  );
$$;

comment on function private.current_profile_id() is 'Perfil de quem está logado (T023).';
comment on function private.is_active_member(uuid) is 'Quem está logado é membro ativo do grupo? (T023)';
comment on function private.is_organizer(uuid) is 'Quem está logado é organizador ativo do grupo? (T023)';

-- Só os papéis da API (que as políticas de RLS usam) podem executar; ninguém mais.
revoke execute on all functions in schema private from public;
grant execute on function private.current_profile_id() to anon, authenticated;
grant execute on function private.is_active_member(uuid) to anon, authenticated;
grant execute on function private.is_organizer(uuid) to anon, authenticated;
