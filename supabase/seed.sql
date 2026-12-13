-- =============================================================================================
-- seed.sql — Dados de DESENVOLVIMENTO (T028)
--
-- Roda SOMENTE no ambiente local, a cada `npx supabase db reset`, logo após as migrações.
-- NUNCA vai para produção (`supabase db push` aplica só as migrações).
--
-- Contas para entrar no app local (senha de desenvolvimento, de propósito simples):
--   ana@exemplo.com  /  senha123   → nome de usuário "ana", ORGANIZADORA do "Futsal da Firma"
--   bia@exemplo.com  /  senha123   → nome de usuário "bia", JOGADORA do "Futsal da Firma"
--
-- O grupo é montado a partir do catálogo (default_config do futsal), do mesmo jeito que a RPC
-- create_group (T052) fará — sem nenhum valor de futsal escrito aqui (princípio II).
-- =============================================================================================

-- ---------------------------------------------------------------------------------------------
-- 1) Contas de login (auth.users + auth.identities), como o Auth do Supabase as cria.
--    O gatilho on_auth_user_created (T022) cria os perfis a partir dos metadados.
-- ---------------------------------------------------------------------------------------------

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  -- O Auth exige texto vazio (e não nulo) nestas colunas:
  confirmation_token, recovery_token, email_change_token_new, email_change
)
values
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-00000000000a',
   'authenticated', 'authenticated', 'ana@exemplo.com',
   extensions.crypt('senha123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"name":"Ana Souza","username":"ana"}',
   now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-00000000000b',
   'authenticated', 'authenticated', 'bia@exemplo.com',
   extensions.crypt('senha123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"name":"Bia Lima","username":"bia"}',
   now(), now(), '', '', '', '');

-- Identidade "e-mail" de cada conta (sem ela, o login por e-mail e senha não funciona).
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       json_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       now(), now(), now()
from auth.users u
where u.email in ('ana@exemplo.com', 'bia@exemplo.com');

-- ---------------------------------------------------------------------------------------------
-- 2) Grupo "Futsal da Firma" com a modalidade copiada do catálogo, Ana organizadora e Bia jogadora,
--    cada uma com a nota padrão em todos os atributos (como a RPC create_group fará).
-- ---------------------------------------------------------------------------------------------

do $$
declare
  v_ana     uuid := (select id from public.profiles where email = 'ana@exemplo.com');
  v_bia     uuid := (select id from public.profiles where email = 'bia@exemplo.com');
  v_mod     public.modalities%rowtype;
  v_group   uuid;
  v_gm      uuid;
  v_member  uuid;
  v_mmp     uuid;
  v_who     record;
begin
  select * into v_mod from public.modalities where key = 'futsal';

  insert into public.groups (name, description, created_by)
  values ('Futsal da Firma', 'Grupo de exemplo do ambiente local.', v_ana)
  returning id into v_group;

  -- Configuração do grupo = cópia do padrão do catálogo (FR-025)
  insert into public.group_modalities (group_id, modality_id, scale_min, scale_max, default_rating_pct, settings, usual_location, usual_schedule)
  values (
    v_group, v_mod.id,
    (v_mod.default_config -> 'scale' ->> 'min')::int,
    (v_mod.default_config -> 'scale' ->> 'max')::int,
    (v_mod.default_config ->> 'defaultRatingPct')::numeric,
    v_mod.default_config -> 'settings',
    'Quadra do bairro', 'quartas, 20h'
  )
  returning id into v_gm;

  insert into public.group_modality_attributes (group_modality_id, key, label, weight, position, sort_order)
  select v_gm, a ->> 'key', a ->> 'label', (a ->> 'weight')::numeric, a ->> 'position', (a ->> 'sortOrder')::int
  from jsonb_array_elements(v_mod.default_config -> 'attributes') a;

  -- Notas padrão de quem entra no grupo: motivo "member_joined" (sistema) para a auditoria da T026
  -- (migração 0014)
  perform set_config('chama.rating_change_reason', 'member_joined', true);

  for v_who in
    select * from (values (v_ana, 'organizer'::public.member_role), (v_bia, 'player'::public.member_role)) as t(profile_id, role)
  loop
    insert into public.memberships (group_id, profile_id, role)
    values (v_group, v_who.profile_id, v_who.role)
    returning id into v_member;

    -- Posição avaliada: a dos atributos do catálogo (MVP: todos da mesma posição)
    insert into public.member_modality_profiles (membership_id, group_modality_id, position)
    values (v_member, v_gm, (v_mod.default_config -> 'attributes' -> 0 ->> 'position'))
    returning id into v_mmp;

    insert into public.ratings (member_modality_profile_id, attribute_id, value)
    select v_mmp, a.id, public.default_rating(gm.default_rating_pct, gm.scale_min, gm.scale_max)
    from public.group_modality_attributes a
    join public.group_modalities gm on gm.id = a.group_modality_id
    where a.group_modality_id = v_gm;
  end loop;

  perform set_config('chama.rating_change_reason', '', true);
end $$;
