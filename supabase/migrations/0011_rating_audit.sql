-- =============================================================================================
-- 0011_rating_audit.sql — Auditoria de notas (T026)
-- Referências: constituição, princípio V (avaliações transparentes e auditáveis: registrar data,
-- hora e organizador); research R13; data-model.md (ratings, rating_changes).
--
-- Toda nota criada ou alterada gera, AUTOMATICAMENTE, uma linha em rating_changes:
--   quem acionou (changed_by), quando (changed_at), valor anterior, valor novo, atributo e motivo.
-- Nenhuma alteração escapa: o registro é feito pelo banco, não pelo app.
--
-- Os dois "quem":
--   ratings.updated_by       = quem DEU o valor. Edição manual → o organizador; valor calculado
--                              pelo sistema (nota padrão, conversão de escala) → nulo.
--   rating_changes.changed_by = quem ACIONOU a mudança (inclusive a conversão de escala).
--                              Nulo só quando não há pessoa logada (ex.: migração, manutenção).
--
-- Motivo: as RPCs avisam o motivo ANTES de gravar as notas, valendo só para a transação atual:
--     perform set_config('chama.rating_change_reason', 'scale_changed', true);
-- Sem aviso, o motivo é 'manual'. O app não consegue forjar este valor (set_config não é exposto
-- pela API).
-- =============================================================================================

-- Motivo da mudança na transação atual (padrão: manual).
create function private.current_rating_change_reason()
returns public.rating_change_reason
language sql
stable
set search_path = ''
as $$
  select coalesce(
    nullif(current_setting('chama.rating_change_reason', true), ''),
    'manual'
  )::public.rating_change_reason;
$$;

revoke execute on function private.current_rating_change_reason() from public;
grant execute on function private.current_rating_change_reason() to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Antes de gravar: preenche ratings.updated_by (a API não permite preenchê-lo à mão — T024)
-- ---------------------------------------------------------------------------------------------

create function public.stamp_rating_author()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Só quando o valor muda (uma atualização que não muda a nota não troca o autor).
  if tg_op = 'INSERT' or new.value is distinct from old.value then
    new.updated_by := case
      when private.current_rating_change_reason() = 'manual' then private.current_profile_id()
      else null -- valor calculado pelo sistema
    end;
  end if;
  return new;
end;
$$;

create trigger ratings_stamp_author
  before insert or update of value on public.ratings
  for each row execute function public.stamp_rating_author();

-- ---------------------------------------------------------------------------------------------
-- Depois de gravar: registra a mudança no histórico
-- SECURITY DEFINER: ninguém da API pode escrever em rating_changes (T024); só este gatilho.
-- ---------------------------------------------------------------------------------------------

create function public.audit_rating_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Gravar o mesmo valor por cima não é uma mudança: não polui o histórico.
  if tg_op = 'UPDATE' and new.value is not distinct from old.value then
    return null;
  end if;

  insert into public.rating_changes (
    rating_id, member_modality_profile_id, attribute_key,
    old_value, new_value, changed_by, reason, changed_at
  )
  select
    new.id,
    new.member_modality_profile_id,
    a.key, -- guardado por extenso: o histórico sobrevive à exclusão do atributo
    case when tg_op = 'UPDATE' then old.value end,
    new.value,
    private.current_profile_id(),
    private.current_rating_change_reason(),
    now()
  from public.group_modality_attributes a
  where a.id = new.attribute_id;

  return null; -- gatilho AFTER: o valor de retorno é ignorado
end;
$$;

create trigger ratings_audit
  after insert or update of value on public.ratings
  for each row execute function public.audit_rating_change();

comment on function public.stamp_rating_author() is
  'Gatilho: preenche ratings.updated_by (manual → organizador; sistema → nulo). T026.';
comment on function public.audit_rating_change() is
  'Gatilho: registra cada mudança de nota em rating_changes (princípio V, T026).';

revoke execute on function public.stamp_rating_author() from public, anon, authenticated;
revoke execute on function public.audit_rating_change() from public, anon, authenticated;
