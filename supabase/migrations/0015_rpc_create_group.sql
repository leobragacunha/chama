-- =============================================================================================
-- 0015_rpc_create_group.sql — RPC create_group (T052)
-- Referências: FR-007, FR-008, FR-009, FR-025, FR-028; data-model.md (groups, group_modalities,
-- group_modality_attributes, memberships, member_modality_profiles, ratings, rating_changes);
-- contracts/routes-and-functions.md. Testes: tests/integration/groups/create-group.test.ts (T050).
--
-- Cria, numa ÚNICA transação (ou tudo, ou nada):
--   1. o grupo;
--   2. a modalidade do grupo, copiando a configuração padrão do catálogo (FR-025);
--   3. os atributos dessa configuração;
--   4. quem chamou como organizador ativo;
--   5. a participação dele na modalidade ("não avaliado") com a nota padrão em cada atributo,
--      calculada por default_rating() — auditada com o motivo 'member_joined' (0011, 0014).
--
-- Princípio II: nada de futsal aqui. Escala, nota padrão, atributos, posições e parâmetros vêm do
-- default_config da modalidade escolhida.
--
-- Recusas (o tradutor de erros do app transforma em DomainError — src/data/supabase/errors.ts):
--   chama:VALIDATION_FAILED, um problema por campo, todos de uma vez (como o formulário, T051):
--     name         required | too_long   (espelha groups_name_length)
--     description  too_long              (espelha groups_description_length)
--     modalityId   required | unavailable
--   'unavailable' vale para modalidade indisponível E inexistente: não revela se uma modalidade
--   escondida existe (decisão da T050).
--   chama:FORBIDDEN quando não há perfil ativo para quem chamou (ex.: conta excluída com sessão
--   ainda aberta).
--
-- Normalização (igual à do formulário): nome e descrição aparados; descrição vazia = sem descrição.
-- Devolve o id do grupo criado; o adaptador lê o GroupDetail em seguida (getGroup).
--
-- A descrição é o ÚLTIMO parâmetro porque é opcional (padrão nulo) e o Postgres exige que
-- parâmetros com padrão venham no fim. A API chama pelos nomes, então a ordem não importa ao app.
-- =============================================================================================

create function public.create_group(p_name text, p_modality_id uuid, p_description text default null)
returns uuid
language plpgsql
security definer -- grava em tabelas que a API não pode escrever diretamente (RLS, T024)
set search_path = ''
as $$
declare
  -- Limites espelhados de 0003_groups.sql.
  c_name_max        constant integer := 60;
  c_description_max constant integer := 280;

  v_profile     uuid := private.current_profile_id();
  v_name        text := btrim(coalesce(p_name, ''));
  v_description text := nullif(btrim(coalesce(p_description, '')), '');
  v_config      jsonb;
  v_issues      jsonb := '[]'::jsonb;
  v_group       uuid;
  v_gm          uuid;
  v_membership  uuid;
  v_mmp         uuid;
begin
  if v_profile is null then
    raise exception 'chama:FORBIDDEN';
  end if;

  -- Nome
  if v_name = '' then
    v_issues := v_issues || jsonb_build_object('field', 'name', 'reason', 'required');
  elsif char_length(v_name) > c_name_max then
    v_issues := v_issues || jsonb_build_object('field', 'name', 'reason', 'too_long');
  end if;

  -- Descrição (opcional)
  if v_description is not null and char_length(v_description) > c_description_max then
    v_issues := v_issues || jsonb_build_object('field', 'description', 'reason', 'too_long');
  end if;

  -- Modalidade: precisa existir E estar disponível no catálogo.
  if p_modality_id is null then
    v_issues := v_issues || jsonb_build_object('field', 'modalityId', 'reason', 'required');
  else
    select m.default_config into v_config
    from public.modalities m
    where m.id = p_modality_id and m.is_available;

    if not found then
      v_issues := v_issues || jsonb_build_object('field', 'modalityId', 'reason', 'unavailable');
    end if;
  end if;

  if jsonb_array_length(v_issues) > 0 then
    raise exception 'chama:VALIDATION_FAILED'
      using detail = jsonb_build_object('issues', v_issues)::text;
  end if;

  -- 1. Grupo
  insert into public.groups (name, description, created_by)
  values (v_name, v_description, v_profile)
  returning id into v_group;

  -- 2. Modalidade do grupo = cópia do padrão do catálogo (FR-025)
  insert into public.group_modalities (
    group_id, modality_id, scale_min, scale_max, default_rating_pct, settings
  )
  values (
    v_group,
    p_modality_id,
    (v_config -> 'scale' ->> 'min')::integer,
    (v_config -> 'scale' ->> 'max')::integer,
    (v_config ->> 'defaultRatingPct')::numeric,
    v_config -> 'settings'
  )
  returning id into v_gm;

  -- 3. Atributos
  insert into public.group_modality_attributes (
    group_modality_id, key, label, weight, position, sort_order
  )
  select v_gm, a ->> 'key', a ->> 'label', (a ->> 'weight')::numeric, a ->> 'position',
         (a ->> 'sortOrder')::integer
  from jsonb_array_elements(v_config -> 'attributes') a;

  -- 4. Criador como organizador ativo
  insert into public.memberships (group_id, profile_id, role, status)
  values (v_group, v_profile, 'organizer', 'active')
  returning id into v_membership;

  -- 5. Participação na modalidade. Posição avaliada: a do primeiro atributo (pela ordem). No MVP
  --    toda modalidade avalia uma única posição; quando houver várias, a escolha virá do formulário.
  insert into public.member_modality_profiles (membership_id, group_modality_id, position)
  select v_membership, v_gm, a.position
  from public.group_modality_attributes a
  where a.group_modality_id = v_gm
  order by a.sort_order, a.key
  limit 1
  returning id into v_mmp;

  -- Notas padrão dadas pelo sistema: o gatilho de auditoria (0011) grava updated_by nulo e
  -- rating_changes com este motivo e changed_by = quem chamou. Vale só para esta transação.
  perform set_config('chama.rating_change_reason', 'member_joined', true);

  insert into public.ratings (member_modality_profile_id, attribute_id, value)
  select v_mmp, a.id, public.default_rating(gm.default_rating_pct, gm.scale_min, gm.scale_max)
  from public.group_modality_attributes a
  join public.group_modalities gm on gm.id = a.group_modality_id
  where a.group_modality_id = v_gm;

  -- Volta ao padrão ('manual'), para nada mais nesta transação herdar o motivo.
  perform set_config('chama.rating_change_reason', '', true);

  return v_group;
end;
$$;

comment on function public.create_group(text, uuid, text) is
  'RPC: cria grupo, modalidade do grupo (cópia do padrão), atributos, criador organizador e suas notas padrão, numa transação (T052).';

-- Só quem está logado cria grupo.
revoke execute on function public.create_group(text, uuid, text) from public, anon;
grant execute on function public.create_group(text, uuid, text) to authenticated;
