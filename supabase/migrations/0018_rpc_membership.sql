-- =============================================================================================
-- 0018_rpc_membership.sql — RPCs de papéis, remoção e participação (T076)
-- Referências: FR-010, FR-019, FR-020, FR-021, FR-028, FR-029a, FR-037; constituição (princípios II
-- e V); data-model.md (memberships, member_modality_profiles, ratings, rating_changes);
-- contracts/routes-and-functions.md. Testes: tests/integration/membership/roles-removal.test.ts
-- (T072) e tests/integration/membership/participation.test.ts (T074).
--
--   set_member_role(group_id, membership_id, role)   promover / rebaixar (FR-019)
--   remove_member(group_id, membership_id)           remover do grupo (FR-021)
--   update_participation(group_id, membership_id,    posição e notas na modalidade (FR-020)
--                        group_modality_id, position, ratings)
--
-- Quem age (as três): só organizador ativo do grupo (private.assert_organizer, 0017):
--   sem conta ativa → chama:FORBIDDEN; não é membro ativo → chama:NOT_A_MEMBER;
--   jogador → chama:FORBIDDEN.
-- O alvo: vínculo inativo, de outro grupo ou inexistente → chama:NOT_A_MEMBER (mesma resposta
-- para os três: não revela se o vínculo existe).
--
-- "Todo grupo tem ≥ 1 organizador ativo" (FR-010) NÃO é conferido aqui: o gatilho da 0010 recusa
-- com chama:LAST_ORGANIZER qualquer mudança que deixe o grupo sem organizador. Uma regra, um lugar.
-- =============================================================================================

-- ---------------------------------------------------------------------------------------------
-- Apoio: o vínculo ATIVO do alvo, neste grupo, travado até o fim da transação
-- ---------------------------------------------------------------------------------------------

create function private.lock_active_membership(p_group_id uuid, p_membership_id uuid)
returns public.memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.memberships;
begin
  select * into v_member
  from public.memberships m
  where m.id = p_membership_id and m.group_id = p_group_id and m.status = 'active'
  for update;

  if not found then
    raise exception 'chama:NOT_A_MEMBER';
  end if;
  return v_member;
end;
$$;

comment on function private.lock_active_membership(uuid, uuid) is
  'Trava e devolve o vínculo ativo do grupo; senão NOT_A_MEMBER (T076).';

revoke execute on function private.lock_active_membership(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- set_member_role — promover ou rebaixar (FR-019)
--
-- Vale para qualquer membro ativo, inclusive o próprio organizador (pode se rebaixar se houver
-- outro; se for o único, o gatilho da 0010 recusa com LAST_ORGANIZER). Dar o papel que a pessoa
-- já tem não muda nada.
-- ---------------------------------------------------------------------------------------------

create function public.set_member_role(
  p_group_id uuid,
  p_membership_id uuid,
  p_role public.member_role
)
returns void
language plpgsql
security definer -- memberships só são gravadas por RPC
set search_path = ''
as $$
begin
  perform private.assert_organizer(p_group_id);
  perform private.lock_active_membership(p_group_id, p_membership_id);

  update public.memberships m
  set role = p_role
  where m.id = p_membership_id and m.role <> p_role;
end;
$$;

comment on function public.set_member_role(uuid, uuid, public.member_role) is
  'RPC: organizador promove ou rebaixa um membro ativo; último organizador protegido pela 0010 (FR-019, T076).';

revoke execute on function public.set_member_role(uuid, uuid, public.member_role) from public, anon;
grant execute on function public.set_member_role(uuid, uuid, public.member_role) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- remove_member — remover do grupo (FR-021, FR-018)
--
-- Regra de src/domain/membership/transitions.ts (removeFromGroup), o GABARITO dos testes: só quem
-- está ativo é removido. Quem já saiu não vira "removido" por cima, senão perderia a volta por link.
-- Um organizador remove outro diretamente, sem rebaixar antes (cenário 9).
-- Remover A SI MESMO → chama:FORBIDDEN (decidido em 2026-12-21): para deixar o grupo existe
-- "Sair" (leave_group, US6), que não marca a pessoa como removida.
--
-- Nada além do vínculo muda: dados de conta, participação, notas e histórico ficam guardados
-- (FR-037, princípio V). O papel fica como estava; quem voltar recebe o papel do convite.
-- ---------------------------------------------------------------------------------------------

create function public.remove_member(p_group_id uuid, p_membership_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.memberships;
begin
  perform private.assert_organizer(p_group_id);
  v_member := private.lock_active_membership(p_group_id, p_membership_id);

  if v_member.profile_id = private.current_profile_id() then
    raise exception 'chama:FORBIDDEN'
      using hint = 'Para deixar o grupo, use "Sair".';
  end if;

  update public.memberships m
  set status = 'inactive', inactive_reason = 'removed', left_at = now()
  where m.id = p_membership_id;
end;
$$;

comment on function public.remove_member(uuid, uuid) is
  'RPC: organizador remove outro membro ativo; preserva participação e histórico (FR-021, T076).';

revoke execute on function public.remove_member(uuid, uuid) from public, anon;
grant execute on function public.remove_member(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- update_participation — posição e notas de um membro numa modalidade do grupo (FR-020)
--
-- Parâmetros opcionais (nulo = não mexe):
--   p_position  uma posição que algum atributo da modalidade do grupo avalia (princípio II: as
--               posições vêm da configuração, nada de lista fixa).
--   p_ratings   jsonb [{ "attribute_id": uuid, "value": número }, ...]. jsonb, e não integer[],
--               para recusar uma nota não inteira em vez de o Postgres arredondá-la.
--
-- Tudo ou nada: valida TUDO antes de gravar e recusa com chama:VALIDATION_FAILED, um problema de
-- cada tipo, todos de uma vez (como a create_group, 0015):
--   groupModalityId  unknown_modality   (o membro não participa dessa modalidade do grupo)
--   position         unknown_position
--   ratings          invalid            (não é uma lista)
--   attributeId      unknown_attribute | duplicate_attribute
--   value            not_integer | out_of_scale   (out_of_scale = o mesmo do gatilho da 0004)
--
-- Gravar: cada nota que muda gera uma linha em rating_changes com changed_by = o organizador e
-- reason = 'manual' (gatilhos da 0011). Mandar notas tira a marca "não avaliado" (FR-028;
-- decidido em 2026-12-21: o organizador revisou o membro, mesmo que só uma nota tenha mudado).
-- Dados de conta não passam por aqui (FR-006).
-- ---------------------------------------------------------------------------------------------

create function public.update_participation(
  p_group_id uuid,
  p_membership_id uuid,
  p_group_modality_id uuid,
  p_position text default null,
  p_ratings jsonb default null
)
returns void
language plpgsql
security definer -- participações e notas só são gravadas por RPC
set search_path = ''
as $$
declare
  v_mmp_id    uuid;
  v_scale_min integer;
  v_scale_max integer;
  v_issues    jsonb := '[]'::jsonb;
  v_issue     jsonb;
  v_rating    jsonb;
  v_value     numeric;
  v_seen      text[] := '{}';
begin
  perform private.assert_organizer(p_group_id);
  perform private.lock_active_membership(p_group_id, p_membership_id);

  -- A participação do membro nessa modalidade (o gatilho da 0004 garante que é do mesmo grupo).
  select p.id, gm.scale_min, gm.scale_max
  into v_mmp_id, v_scale_min, v_scale_max
  from public.member_modality_profiles p
  join public.group_modalities gm on gm.id = p.group_modality_id
  where p.membership_id = p_membership_id and p.group_modality_id = p_group_modality_id
  for update of p;

  if not found then
    raise exception 'chama:VALIDATION_FAILED'
      using detail = jsonb_build_object('issues', jsonb_build_array(
        jsonb_build_object('field', 'groupModalityId', 'reason', 'unknown_modality')
      ))::text;
  end if;

  -- Posição: precisa ser avaliada por algum atributo desta modalidade do grupo.
  if p_position is not null and not exists (
    select 1
    from public.group_modality_attributes a
    where a.group_modality_id = p_group_modality_id and a.position = p_position
  ) then
    v_issues := v_issues || jsonb_build_object('field', 'position', 'reason', 'unknown_position');
  end if;

  -- Notas.
  if p_ratings is not null and jsonb_typeof(p_ratings) <> 'array' then
    v_issues := v_issues || jsonb_build_object('field', 'ratings', 'reason', 'invalid');
  elsif p_ratings is not null then
    for v_rating in select r from jsonb_array_elements(p_ratings) as r loop
      v_issue := null;

      -- Comparado como texto: um identificador malformado vira "atributo desconhecido", e não
      -- um erro de conversão.
      if not exists (
        select 1
        from public.group_modality_attributes a
        where a.group_modality_id = p_group_modality_id
          and a.id::text = v_rating ->> 'attribute_id'
      ) then
        v_issue := jsonb_build_object('field', 'attributeId', 'reason', 'unknown_attribute');
      elsif (v_rating ->> 'attribute_id') = any (v_seen) then
        v_issue := jsonb_build_object('field', 'attributeId', 'reason', 'duplicate_attribute');
      elsif jsonb_typeof(v_rating -> 'value') is distinct from 'number' then
        v_issue := jsonb_build_object('field', 'value', 'reason', 'not_integer');
      else
        -- numeric antes de integer: um número enorme cai em out_of_scale, e não em estouro.
        v_value := (v_rating ->> 'value')::numeric;
        if v_value <> trunc(v_value) then
          v_issue := jsonb_build_object('field', 'value', 'reason', 'not_integer');
        elsif v_value < v_scale_min or v_value > v_scale_max then
          v_issue := jsonb_build_object('field', 'value', 'reason', 'out_of_scale');
        end if;
      end if;

      v_seen := v_seen || (v_rating ->> 'attribute_id');
      if v_issue is not null and not v_issues @> jsonb_build_array(v_issue) then
        v_issues := v_issues || v_issue;
      end if;
    end loop;
  end if;

  if jsonb_array_length(v_issues) > 0 then
    raise exception 'chama:VALIDATION_FAILED'
      using detail = jsonb_build_object('issues', v_issues)::text;
  end if;

  -- Gravar. Tudo validado: daqui em diante só falha por erro de programação.
  if p_position is not null then
    update public.member_modality_profiles p
    set position = p_position
    where p.id = v_mmp_id;
  end if;

  if p_ratings is not null and jsonb_array_length(p_ratings) > 0 then
    -- Motivo 'manual' (padrão da 0011), dito explicitamente: a auditoria registra o organizador.
    perform set_config('chama.rating_change_reason', '', true);

    -- Upsert: um atributo sem nota ainda (não deveria acontecer, FR-028) ganha a nota agora.
    insert into public.ratings (member_modality_profile_id, attribute_id, value)
    select v_mmp_id, (r ->> 'attribute_id')::uuid, (r ->> 'value')::integer
    from jsonb_array_elements(p_ratings) as r
    on conflict (member_modality_profile_id, attribute_id)
      do update set value = excluded.value;

    update public.member_modality_profiles p
    set is_unrated = false
    where p.id = v_mmp_id;
  end if;
end;
$$;

comment on function public.update_participation(uuid, uuid, uuid, text, jsonb) is
  'RPC: organizador edita posição e notas de um membro ativo, tudo ou nada, com auditoria (FR-020, T076).';

revoke execute on function public.update_participation(uuid, uuid, uuid, text, jsonb) from public, anon;
grant execute on function public.update_participation(uuid, uuid, uuid, text, jsonb) to authenticated;
