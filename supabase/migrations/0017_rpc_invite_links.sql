-- =============================================================================================
-- 0017_rpc_invite_links.sql — RPCs dos links de convite (T061)
-- Referências: FR-013 a FR-016, FR-018, FR-023, FR-028, FR-037; research R8; constituição
-- (princípio V); data-model.md (invite_links, memberships, "Transições de estado");
-- contracts/routes-and-functions.md. Testes: tests/integration/invites/invite-links.test.ts (T058).
--
--   create_invite_link(group_id)          organizador gera um link (token sorteado aqui)
--   revoke_invite_link(group_id, link_id) organizador revoga um link do grupo
--   preview_invite(token)                 o que a página de confirmação mostra (também a visitantes)
--   accept_invite_link(token)             entrar no grupo pelo link
--
-- A regra de quem entra é a de src/domain/membership/transitions.ts (joinByLink), que os testes
-- usam como GABARITO: mudar a regra aqui sem mudar lá (ou o contrário) faz um teste falhar.
--   nunca participou → entra como jogador, com participação "não avaliado" e notas padrão
--   saiu (left)      → volta como jogador, com as notas e os dados preservados (FR-037)
--   já é membro      → nada muda (FR-015)
--   removido         → chama:MEMBER_REMOVED (FR-018)
--   conta excluída   → chama:FORBIDDEN
--
-- Link revogado, inexistente ou de grupo excluído (a cascata apaga os links) → chama:INVITE_INVALID.
-- Gerar ou revogar: quem não é membro → chama:NOT_A_MEMBER; jogador → chama:FORBIDDEN.
-- =============================================================================================

-- ---------------------------------------------------------------------------------------------
-- Apoio: só organizadores mexem nos links
-- ---------------------------------------------------------------------------------------------

create function private.assert_organizer(p_group_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.current_profile_id() is null then
    raise exception 'chama:FORBIDDEN';
  end if;
  -- "Não membro" não revela se o grupo existe (FR-023).
  if not private.is_active_member(p_group_id) then
    raise exception 'chama:NOT_A_MEMBER';
  end if;
  if not private.is_organizer(p_group_id) then
    raise exception 'chama:FORBIDDEN';
  end if;
end;
$$;

comment on function private.assert_organizer(uuid) is
  'Recusa com NOT_A_MEMBER ou FORBIDDEN quem não é organizador ativo do grupo (T061).';

revoke execute on function private.assert_organizer(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Apoio: participação e notas padrão de quem entra (FR-028)
--
-- Cria a participação em cada modalidade do grupo em que o membro AINDA não tem uma, marcada como
-- "não avaliado", com a nota padrão (default_rating) em cada atributo. Quem volta ao grupo já tem
-- as participações preservadas, que ficam como estão; só uma modalidade nova ganha participação.
-- Mesmo cálculo e mesma auditoria da create_group (0015).
-- ---------------------------------------------------------------------------------------------

create function private.add_missing_modality_profiles(p_membership_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_gm  record;
  v_mmp uuid;
begin
  for v_gm in
    select gm.id, gm.default_rating_pct, gm.scale_min, gm.scale_max
    from public.memberships m
    join public.group_modalities gm on gm.group_id = m.group_id
    where m.id = p_membership_id
      and not exists (
        select 1
        from public.member_modality_profiles p
        where p.membership_id = p_membership_id and p.group_modality_id = gm.id
      )
  loop
    -- Posição avaliada: a do primeiro atributo (pela ordem), como na create_group.
    insert into public.member_modality_profiles (membership_id, group_modality_id, position)
    select p_membership_id, v_gm.id, a.position
    from public.group_modality_attributes a
    where a.group_modality_id = v_gm.id
    order by a.sort_order, a.key
    limit 1
    returning id into v_mmp;

    -- Notas dadas pelo sistema: auditoria com o motivo 'member_joined' e updated_by nulo (0011).
    perform set_config('chama.rating_change_reason', 'member_joined', true);

    insert into public.ratings (member_modality_profile_id, attribute_id, value)
    select v_mmp, a.id, public.default_rating(v_gm.default_rating_pct, v_gm.scale_min, v_gm.scale_max)
    from public.group_modality_attributes a
    where a.group_modality_id = v_gm.id;

    perform set_config('chama.rating_change_reason', '', true);
  end loop;
end;
$$;

comment on function private.add_missing_modality_profiles(uuid) is
  'Cria participação "não avaliado" e notas padrão nas modalidades do grupo que o membro ainda não tem (T061).';

revoke execute on function private.add_missing_modality_profiles(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- create_invite_link — gera um link novo (FR-013)
--
-- Token: 32 caracteres base62 sorteados com bytes criptograficamente seguros (pgcrypto), ≈ 190
-- bits, bem acima dos 128 exigidos (R8). O resto da divisão por 62 favorece um pouco os primeiros
-- caracteres; com 32 posições isso não chega perto de tornar o token adivinhável.
-- ---------------------------------------------------------------------------------------------

create function public.create_invite_link(p_group_id uuid)
returns public.invite_links
language plpgsql
security definer -- invite_links não tem escrita pela API (só por estas RPCs)
set search_path = ''
as $$
declare
  c_alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  c_length   constant integer := 32;

  v_bytes bytea := extensions.gen_random_bytes(c_length);
  v_token text;
  v_link  public.invite_links;
begin
  perform private.assert_organizer(p_group_id);

  select string_agg(substr(c_alphabet, get_byte(v_bytes, i) % 62 + 1, 1), '' order by i)
  into v_token
  from generate_series(0, c_length - 1) as i;

  insert into public.invite_links (group_id, token, created_by)
  values (p_group_id, v_token, private.current_profile_id())
  returning * into v_link;

  return v_link;
end;
$$;

comment on function public.create_invite_link(uuid) is
  'RPC: organizador gera um link de convite com token de alta entropia (FR-013, R8, T061).';

revoke execute on function public.create_invite_link(uuid) from public, anon;
grant execute on function public.create_invite_link(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- revoke_invite_link — revoga um link do grupo (FR-013). Os outros links continuam valendo.
-- Revogar de novo mantém a data da primeira revogação.
-- ---------------------------------------------------------------------------------------------

create function public.revoke_invite_link(p_group_id uuid, p_link_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_organizer(p_group_id);

  update public.invite_links l
  set revoked_at = coalesce(l.revoked_at, now())
  where l.id = p_link_id and l.group_id = p_group_id;

  if not found then
    raise exception 'chama:INVITE_INVALID';
  end if;
end;
$$;

comment on function public.revoke_invite_link(uuid, uuid) is
  'RPC: organizador revoga um link de convite do grupo (FR-013, T061).';

revoke execute on function public.revoke_invite_link(uuid, uuid) from public, anon;
grant execute on function public.revoke_invite_link(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- preview_invite — o que a página de confirmação mostra (FR-014, FR-023, princípio V)
--
-- ÚNICA exceção à regra "só membros veem dados do grupo": quem tem um link válido vê APENAS o nome
-- do grupo. A resposta é montada campo a campo, para nada além disso escapar:
--   { group_name, viewer }  viewer = signed_out | can_join | can_rejoin | already_member
--   group_id só para quem JÁ é membro (que já vê o grupo), para o app levá-lo até ele.
-- Aberta a visitantes: quem ainda não tem conta precisa ver o nome do grupo antes de se cadastrar.
-- ---------------------------------------------------------------------------------------------

create function public.preview_invite(p_token text)
returns jsonb
language plpgsql
stable
security definer -- lê o grupo para quem não é membro (só o nome sai daqui)
set search_path = ''
as $$
declare
  v_profile uuid := private.current_profile_id();
  v_group   record;
  v_member  record;
begin
  select g.id, g.name into v_group
  from public.invite_links l
  join public.groups g on g.id = l.group_id
  where l.token = p_token and l.revoked_at is null;

  if not found then
    raise exception 'chama:INVITE_INVALID';
  end if;

  if v_profile is null then
    return jsonb_build_object('group_name', v_group.name, 'viewer', 'signed_out');
  end if;

  select m.status, m.inactive_reason into v_member
  from public.memberships m
  where m.group_id = v_group.id and m.profile_id = v_profile;

  if not found then
    return jsonb_build_object('group_name', v_group.name, 'viewer', 'can_join');
  elsif v_member.status = 'active' then
    return jsonb_build_object(
      'group_name', v_group.name, 'viewer', 'already_member', 'group_id', v_group.id
    );
  elsif v_member.inactive_reason = 'left' then
    return jsonb_build_object('group_name', v_group.name, 'viewer', 'can_rejoin');
  elsif v_member.inactive_reason = 'removed' then
    raise exception 'chama:MEMBER_REMOVED';
  else
    raise exception 'chama:FORBIDDEN'; -- conta excluída: definitivo
  end if;
end;
$$;

comment on function public.preview_invite(text) is
  'RPC: nome do grupo e situação de quem abriu o link; nada além disso (FR-023, princípio V, T061).';

revoke execute on function public.preview_invite(text) from public;
grant execute on function public.preview_invite(text) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- accept_invite_link — entrar no grupo pelo link (FR-014, FR-015, FR-018, FR-037)
-- Devolve { group_id, reactivated }: reactivated = true quando foi uma volta ao grupo.
-- Só para quem está logado: o visitante precisa entrar ou se cadastrar antes.
-- ---------------------------------------------------------------------------------------------

create function public.accept_invite_link(p_token text)
returns jsonb
language plpgsql
security definer -- memberships e participações só são gravadas por RPC
set search_path = ''
as $$
declare
  v_profile       uuid := private.current_profile_id();
  v_group_id      uuid;
  v_member        record;
  v_membership_id uuid;
begin
  if v_profile is null then
    raise exception 'chama:FORBIDDEN';
  end if;

  select l.group_id into v_group_id
  from public.invite_links l
  where l.token = p_token and l.revoked_at is null;

  if not found then
    raise exception 'chama:INVITE_INVALID';
  end if;

  -- Trava o vínculo (se houver) até o fim da transação: dois toques seguidos em "Confirmar" não
  -- reativam nem criam duas vezes.
  select m.id, m.status, m.inactive_reason into v_member
  from public.memberships m
  where m.group_id = v_group_id and m.profile_id = v_profile
  for update;

  if not found then
    insert into public.memberships (group_id, profile_id, role, status)
    values (v_group_id, v_profile, 'player', 'active')
    returning id into v_membership_id;
    perform private.add_missing_modality_profiles(v_membership_id);
    return jsonb_build_object('group_id', v_group_id, 'reactivated', false);
  end if;

  if v_member.status = 'active' then
    return jsonb_build_object('group_id', v_group_id, 'reactivated', false);
  elsif v_member.inactive_reason = 'removed' then
    raise exception 'chama:MEMBER_REMOVED';
  elsif v_member.inactive_reason = 'account_deleted' then
    raise exception 'chama:FORBIDDEN';
  end if;

  -- Saiu por conta própria: volta como jogador, no MESMO vínculo, com as participações e notas
  -- preservadas (FR-037). joined_at passa a ser a data da volta.
  update public.memberships m
  set status = 'active', role = 'player', inactive_reason = null, left_at = null, joined_at = now()
  where m.id = v_member.id;
  perform private.add_missing_modality_profiles(v_member.id);
  return jsonb_build_object('group_id', v_group_id, 'reactivated', true);
end;
$$;

comment on function public.accept_invite_link(text) is
  'RPC: entra no grupo pelo link; reativa quem saiu e recusa removidos (FR-014 a FR-018, FR-037, T061).';

revoke execute on function public.accept_invite_link(text) from public, anon;
grant execute on function public.accept_invite_link(text) to authenticated;
