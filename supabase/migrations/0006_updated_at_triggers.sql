-- =============================================================================================
-- 0006_updated_at_triggers.sql — Liga o gatilho set_updated_at() às tabelas que mudam (T021)
--
-- data-model.md, "Carimbos de tempo": `updated_at` é atualizado AUTOMATICAMENTE pelo banco a cada
-- UPDATE; o código nunca o preenche à mão (mesmo que tente, o gatilho sobrescreve).
-- A função set_updated_at() foi criada em 0001_base.sql (T016).
--
-- Tabelas SEM updated_at (só inserção): rating_changes, deletion_request_responses, invite_links
-- (a revogação usa revoked_at) e modalities (alterada só por migração).
-- Tabela nova com updated_at? Acrescente o gatilho dela aqui numa migração nova.
-- =============================================================================================

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger groups_set_updated_at
  before update on public.groups
  for each row execute function public.set_updated_at();

create trigger group_modalities_set_updated_at
  before update on public.group_modalities
  for each row execute function public.set_updated_at();

create trigger group_modality_attributes_set_updated_at
  before update on public.group_modality_attributes
  for each row execute function public.set_updated_at();

create trigger memberships_set_updated_at
  before update on public.memberships
  for each row execute function public.set_updated_at();

create trigger member_modality_profiles_set_updated_at
  before update on public.member_modality_profiles
  for each row execute function public.set_updated_at();

create trigger ratings_set_updated_at
  before update on public.ratings
  for each row execute function public.set_updated_at();

create trigger direct_invites_set_updated_at
  before update on public.direct_invites
  for each row execute function public.set_updated_at();

create trigger deletion_requests_set_updated_at
  before update on public.deletion_requests
  for each row execute function public.set_updated_at();
