-- =============================================================================================
-- 0007_profile_sync.sql — Perfil criado no cadastro e e-mail sincronizado com o Auth (T022)
-- Referências: data-model.md (profiles), research R6, FR-001, FR-002, FR-006.
--
-- Fluxo do cadastro (adaptador AuthPort.signUp, T044):
--   1. pergunta username_available(nome de usuário)  → se false, USERNAME_TAKEN (mensagem clara);
--   2. chama o Auth com nome e nome de usuário nos metadados;
--   3. o gatilho abaixo cria o perfil NA MESMA OPERAÇÃO do Auth: se falhar, nada é criado.
-- A unicidade de profiles_username_key continua sendo a garantia final (empate raro entre duas
-- pessoas no mesmo segundo → erro genérico, mas nunca dois perfis com o mesmo nome de usuário).
-- =============================================================================================

-- ---------------------------------------------------------------------------------------------
-- Cria o perfil quando uma conta é criada no Auth
-- ---------------------------------------------------------------------------------------------

create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer -- grava em public.profiles, que tem RLS; roda com o dono da função
set search_path = ''
as $$
begin
  insert into public.profiles (auth_user_id, name, email, username)
  values (
    new.id,
    btrim(new.raw_user_meta_data ->> 'name'),
    new.email,
    -- Opcional. Normalizado para minúsculas (o banco exige — profiles_username_format).
    nullif(lower(btrim(new.raw_user_meta_data ->> 'username')), '')
  );
  return new;
end;
$$;

comment on function public.handle_new_auth_user() is
  'Gatilho em auth.users: cria o perfil com nome, e-mail e nome de usuário dos metadados (T022).';

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- ---------------------------------------------------------------------------------------------
-- Mantém profiles.email igual ao e-mail do Auth (FR-006)
-- O Auth só troca o e-mail depois da confirmação da mudança (double_confirm_changes), então o
-- perfil passa a ter o e-mail novo apenas quando ele for de fato confirmado.
-- ---------------------------------------------------------------------------------------------

create function public.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
     set email = new.email
   where auth_user_id = new.id;
  return new;
end;
$$;

comment on function public.sync_profile_email() is
  'Gatilho em auth.users: copia o e-mail confirmado para profiles.email (T022).';

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.sync_profile_email();

-- ---------------------------------------------------------------------------------------------
-- RPC username_available — "este nome de usuário está livre?"
--
-- Chamada ANTES do cadastro (e na troca de nome de usuário), porque o Auth esconde o motivo
-- quando o gatilho acima falha por nome repetido. Pode ser chamada sem login (tela de cadastro).
-- Revela só "livre ou não", como qualquer formulário de cadastro; nunca revela e-mail nem perfil.
-- ---------------------------------------------------------------------------------------------

create function public.username_available(p_username text)
returns boolean
language sql
stable
security definer -- precisa ler profiles, que o RLS fecha para quem não está logado
set search_path = ''
as $$
  select not exists (
    select 1 from public.profiles
    where username = lower(btrim(p_username))::extensions.citext
  );
$$;

comment on function public.username_available(text) is
  'RPC: true se o nome de usuário (normalizado para minúsculas) está livre (T022).';

-- Quem pode chamar: visitante (cadastro) e usuário logado (troca de nome de usuário).
revoke execute on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

-- As funções de gatilho não devem ser chamadas diretamente pela API.
revoke execute on function public.handle_new_auth_user() from public, anon, authenticated;
revoke execute on function public.sync_profile_email() from public, anon, authenticated;
