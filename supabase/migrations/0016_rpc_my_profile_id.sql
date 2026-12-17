-- =============================================================================================
-- 0016_rpc_my_profile_id.sql — RPC my_profile_id (T053)
-- Referências: data-model.md (profiles), 0008_rls_helpers.sql, 0009_rls_policies.sql.
--
-- Por que existe: o app precisa saber qual é o PRÓPRIO perfil para achar o próprio vínculo
-- (memberships.profile_id) e, com ele, o próprio papel em cada grupo (GroupDetail.myRole). Mas a
-- coluna profiles.auth_user_id não sai pela API (0009): sem ela, o cliente não distingue o próprio
-- perfil do perfil dos colegas de grupo. Decisão do desenvolvedor (2026-12-13): uma RPC mínima.
--
-- Revela só o id do perfil de QUEM CHAMA (o mesmo que private.current_profile_id() já calcula),
-- nunca nada de terceiros. Nulo quando a conta foi excluída (R9). Reaproveitável na T091.
-- =============================================================================================

create function public.my_profile_id()
returns uuid
language sql
stable
security definer -- lê profiles.auth_user_id, que a API não expõe
set search_path = ''
as $$
  select private.current_profile_id();
$$;

comment on function public.my_profile_id() is
  'RPC: id do perfil de quem está logado (nulo se a conta foi excluída). T053.';

-- Só quem está logado tem perfil.
revoke execute on function public.my_profile_id() from public, anon;
grant execute on function public.my_profile_id() to authenticated;
