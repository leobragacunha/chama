-- =============================================================================================
-- 0010_organizer_invariant.sql — Todo grupo mantém ≥ 1 organizador ativo (T025)
-- Referências: FR-010 ("o último organizador não pode ser rebaixado, sair ou ser removido sem
-- antes promover outro"), data-model.md (memberships, "Invariante (gatilho)").
--
-- Quando um vínculo que ERA de organizador ativo muda (rebaixar, sair, ser removido, conta
-- excluída) ou é apagado, o gatilho confere se o grupo ainda tem algum organizador ativo.
-- Se não tiver, a operação inteira é cancelada com 'chama:LAST_ORGANIZER' (o tradutor de erros
-- do app transforma isso em DomainError LAST_ORGANIZER).
--
-- Exceção: excluir o PRÓPRIO GRUPO (cascata) apaga todos os vínculos — permitido.
-- =============================================================================================

create function public.enforce_organizer_invariant()
returns trigger
language plpgsql
security definer -- precisa contar TODOS os organizadores, independentemente do RLS de quem alterou
set search_path = ''
as $$
declare
  v_group_id uuid := old.group_id;
begin
  -- Trava a linha do grupo até o fim da transação. Duas alterações simultâneas no mesmo grupo
  -- passam a acontecer uma depois da outra; a segunda conta já vendo o resultado da primeira.
  -- (Sem isto, dois organizadores rebaixando um ao outro AO MESMO TEMPO deixariam o grupo sem
  -- nenhum: cada um veria "ainda sobra o outro".)
  -- Se o grupo não existe mais (está sendo excluído em cascata), não há o que proteger.
  perform 1 from public.groups g where g.id = v_group_id for update;
  if not found then
    return null;
  end if;

  if not exists (
    select 1
    from public.memberships m
    where m.group_id = v_group_id
      and m.status = 'active'
      and m.role = 'organizer'
  ) then
    raise exception 'chama:LAST_ORGANIZER'
      using hint = 'Promova outro membro a organizador antes.';
  end if;

  return null; -- gatilho AFTER: o valor de retorno é ignorado
end;
$$;

comment on function public.enforce_organizer_invariant() is
  'Gatilho: impede que um grupo fique sem organizador ativo (FR-010, T025).';

revoke execute on function public.enforce_organizer_invariant() from public, anon, authenticated;

-- Só dispara quando o vínculo ANTERIOR era de organizador ativo (outras mudanças não importam).
-- AFTER: confere o resultado final do comando inteiro (ex.: um UPDATE que rebaixa vários de uma vez).
create trigger memberships_keep_one_organizer_on_update
  after update of role, status on public.memberships
  for each row
  when (old.role = 'organizer' and old.status = 'active')
  execute function public.enforce_organizer_invariant();

create trigger memberships_keep_one_organizer_on_delete
  after delete on public.memberships
  for each row
  when (old.role = 'organizer' and old.status = 'active')
  execute function public.enforce_organizer_invariant();
