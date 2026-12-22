-- =============================================================================================
-- 0019_rpc_direct_invites.sql — RPCs do convite direto (T077)
-- Referências: FR-017, FR-018, FR-023, FR-028, FR-037; research R8; constituição (princípio V);
-- data-model.md (direct_invites, memberships); contracts/routes-and-functions.md.
-- Testes: tests/integration/membership/direct-invites.test.ts (T073).
--
--   find_account_for_invite(group_id, identifier)   organizador acha uma conta pela busca EXATA
--   send_direct_invite(group_id, profile_id, role)  organizador convida, com o papel escolhido
--   list_my_pending_direct_invites()                 o convidado vê os próprios convites pendentes
--   respond_direct_invite(invite_id, accept)         o convidado aceita ou recusa
--
-- A quarta RPC não estava na lista da T077: o convidado precisa ver o NOME do grupo antes de
-- entrar, mas o RLS não o deixa ler `groups` (princípio V). Como a preview_invite (0017), ela
-- devolve do grupo só o nome.
--
-- Buscar e enviar: quem não é membro → chama:NOT_A_MEMBER; jogador → chama:FORBIDDEN
-- (private.assert_organizer, 0017).
--
-- A regra de quem entra ao ACEITAR é a de src/domain/membership/transitions.ts
-- (joinByDirectInvite), o GABARITO dos testes:
--   nunca participou → entra com o papel do convite, participação "não avaliado" e notas padrão
--   saiu ou removido → volta com o papel do convite, notas preservadas (FR-037); o convite direto
--                      desfaz o bloqueio de removido (FR-018)
--   já é membro      → chama:ALREADY_MEMBER
--   conta excluída   → chama:FORBIDDEN
-- =============================================================================================

-- ---------------------------------------------------------------------------------------------
-- find_account_for_invite — busca EXATA por e-mail ou nome de usuário (FR-017, R8)
--
-- Privacidade: só correspondência exata (nada de "começa com"), e a resposta é montada campo a
-- campo, só com o que o organizador precisa para confirmar a pessoa: { profile_id, name,
-- avatar_path }. Nunca o e-mail nem o nome de usuário. Sem correspondência → null.
--
-- Maiúsculas não importam (email e username são citext, como no cadastro). O operador é escrito
-- por extenso: com search_path vazio, um `=` simples poderia cair na comparação de TEXTO, que
-- diferencia maiúsculas, sem dar erro nenhum.
-- Conta excluída não é encontrada: o banco apaga e-mail e nome de usuário dela (0002).
-- ---------------------------------------------------------------------------------------------

create function public.find_account_for_invite(p_group_id uuid, p_identifier text)
returns jsonb
language plpgsql
stable
security definer -- lê profiles de quem não é do grupo (só nome e foto saem daqui)
set search_path = ''
as $$
declare
  v_identifier extensions.citext := nullif(btrim(p_identifier), '');
  v_found      record;
begin
  perform private.assert_organizer(p_group_id);

  if v_identifier is null then
    return null;
  end if;

  select p.id, p.name, p.avatar_path into v_found
  from public.profiles p
  where p.deleted_at is null
    and (p.email operator(extensions.=) v_identifier
         or p.username operator(extensions.=) v_identifier)
  limit 1; -- e-mail e nome de usuário são únicos; dois resultados só se forem a mesma conta

  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'profile_id', v_found.id, 'name', v_found.name, 'avatar_path', v_found.avatar_path
  );
end;
$$;

comment on function public.find_account_for_invite(uuid, text) is
  'RPC: organizador acha uma conta por e-mail ou nome de usuário exatos; devolve só id, nome e foto (FR-017, T077).';

revoke execute on function public.find_account_for_invite(uuid, text) from public, anon;
grant execute on function public.find_account_for_invite(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- send_direct_invite — convidar uma conta com um papel (FR-017)
--
-- Já é membro ativo → chama:ALREADY_MEMBER. Quem saiu ou foi removido PODE ser convidado: é o
-- caminho de volta de quem foi removido (FR-018).
-- Conta inexistente ou excluída → chama:VALIDATION_FAILED { profileId, unknown_account }.
-- Reenviar com convite pendente (decidido em 2026-12-21): o MESMO convite, com o papel e quem
-- convidou do envio mais recente. O `on conflict` usa o índice único parcial da 0005 (um pendente
-- por pessoa e grupo), então dois envios simultâneos também não criam dois convites.
-- ---------------------------------------------------------------------------------------------

create function public.send_direct_invite(
  p_group_id uuid,
  p_profile_id uuid,
  p_role public.member_role
)
returns public.direct_invites
language plpgsql
security definer -- direct_invites não tem escrita pela API (só por estas RPCs)
set search_path = ''
as $$
declare
  v_invite public.direct_invites;
begin
  perform private.assert_organizer(p_group_id);

  if not exists (
    select 1 from public.profiles p where p.id = p_profile_id and p.deleted_at is null
  ) then
    raise exception 'chama:VALIDATION_FAILED'
      using detail = jsonb_build_object('issues', jsonb_build_array(
        jsonb_build_object('field', 'profileId', 'reason', 'unknown_account')
      ))::text;
  end if;

  if exists (
    select 1
    from public.memberships m
    where m.group_id = p_group_id and m.profile_id = p_profile_id and m.status = 'active'
  ) then
    raise exception 'chama:ALREADY_MEMBER';
  end if;

  insert into public.direct_invites (group_id, invitee_profile_id, role, invited_by)
  values (p_group_id, p_profile_id, p_role, private.current_profile_id())
  on conflict (group_id, invitee_profile_id) where status = 'pending'
    do update set role = excluded.role, invited_by = excluded.invited_by
  returning * into v_invite;

  return v_invite;
end;
$$;

comment on function public.send_direct_invite(uuid, uuid, public.member_role) is
  'RPC: organizador convida uma conta com um papel; reenviar atualiza o pendente (FR-017, T077).';

revoke execute on function public.send_direct_invite(uuid, uuid, public.member_role) from public, anon;
grant execute on function public.send_direct_invite(uuid, uuid, public.member_role) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- list_my_pending_direct_invites — meus convites pendentes, com o nome do grupo (FR-023)
--
-- Do grupo, SÓ o nome (a única informação visível antes de entrar). Fica de fora o convite de um
-- grupo em que a pessoa já é membro ativo (entrou por link depois de convidada): aceitar daria
-- ALREADY_MEMBER, então não há o que responder.
-- ---------------------------------------------------------------------------------------------

create function public.list_my_pending_direct_invites()
returns table (
  id uuid,
  group_id uuid,
  group_name text,
  role public.member_role,
  status public.invite_status,
  created_at timestamptz
)
language sql
stable
security definer -- lê o nome de um grupo de que a pessoa ainda não é membro
set search_path = ''
as $$
  select i.id, i.group_id, g.name, i.role, i.status, i.created_at
  from public.direct_invites i
  join public.groups g on g.id = i.group_id
  where i.invitee_profile_id = private.current_profile_id()
    and i.status = 'pending'
    and not exists (
      select 1
      from public.memberships m
      where m.group_id = i.group_id and m.profile_id = i.invitee_profile_id and m.status = 'active'
    )
  order by i.created_at desc;
$$;

comment on function public.list_my_pending_direct_invites() is
  'RPC: convites diretos pendentes de quem está logado; do grupo, só o nome (FR-023, T077).';

revoke execute on function public.list_my_pending_direct_invites() from public, anon;
grant execute on function public.list_my_pending_direct_invites() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- respond_direct_invite — aceitar ou recusar (FR-017, FR-018, FR-037)
--
-- Convite que não é seu, inexistente ou já respondido → chama:INVITE_INVALID (a mesma resposta
-- para os três: não revela se o convite existe).
-- Recusar: o convite fica 'declined' e nada mais muda.
-- Aceitar: regra do gabarito (joinByDirectInvite, ver o topo). Recusado o aceite, a transação é
-- desfeita e o convite continua pendente (a pessoa ainda pode recusá-lo).
-- ---------------------------------------------------------------------------------------------

create function public.respond_direct_invite(p_invite_id uuid, p_accept boolean)
returns void
language plpgsql
security definer -- memberships, participações e convites só são gravados por RPC
set search_path = ''
as $$
declare
  v_profile       uuid := private.current_profile_id();
  v_invite        public.direct_invites;
  v_member        record;
  v_membership_id uuid;
begin
  if v_profile is null then
    raise exception 'chama:FORBIDDEN';
  end if;

  -- Trava o convite: dois toques seguidos em "Aceitar" não respondem duas vezes.
  select * into v_invite
  from public.direct_invites i
  where i.id = p_invite_id and i.invitee_profile_id = v_profile and i.status = 'pending'
  for update;

  if not found then
    raise exception 'chama:INVITE_INVALID';
  end if;

  if not coalesce(p_accept, false) then
    update public.direct_invites i set status = 'declined' where i.id = v_invite.id;
    return;
  end if;

  select m.id, m.status, m.inactive_reason into v_member
  from public.memberships m
  where m.group_id = v_invite.group_id and m.profile_id = v_profile
  for update;

  if not found then
    insert into public.memberships (group_id, profile_id, role, status)
    values (v_invite.group_id, v_profile, v_invite.role, 'active')
    returning id into v_membership_id;
  elsif v_member.status = 'active' then
    raise exception 'chama:ALREADY_MEMBER';
  elsif v_member.inactive_reason = 'account_deleted' then
    raise exception 'chama:FORBIDDEN';
  else
    -- Saiu ou foi removido: volta no MESMO vínculo, com o papel do convite e as participações e
    -- notas preservadas (FR-037). joined_at passa a ser a data da volta.
    update public.memberships m
    set status = 'active', role = v_invite.role, inactive_reason = null, left_at = null,
        joined_at = now()
    where m.id = v_member.id;
    v_membership_id := v_member.id;
  end if;

  -- Participação "não avaliado" e notas padrão só nas modalidades que o membro ainda não tem (0017).
  perform private.add_missing_modality_profiles(v_membership_id);

  update public.direct_invites i set status = 'accepted' where i.id = v_invite.id;
end;
$$;

comment on function public.respond_direct_invite(uuid, boolean) is
  'RPC: o convidado aceita (com o papel do convite; desfaz bloqueio de removido) ou recusa (FR-017, FR-018, T077).';

revoke execute on function public.respond_direct_invite(uuid, boolean) from public, anon;
grant execute on function public.respond_direct_invite(uuid, boolean) to authenticated;
