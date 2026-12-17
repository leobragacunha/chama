-- =============================================================================================
-- 0001_base.sql — Base do banco do Chama (T016)
--
-- Extensões, tipos enumerados, gatilho de `updated_at` e a função de nota padrão.
-- Nenhuma tabela aqui: elas vêm nas migrações seguintes (0002 em diante).
-- Referências: specs/001-groups-members/data-model.md e research.md (R11).
-- =============================================================================================

-- ---------------------------------------------------------------------------------------------
-- Extensões (no esquema `extensions`, padrão do Supabase)
-- ---------------------------------------------------------------------------------------------

-- citext: texto que compara sem diferenciar maiúsculas/minúsculas.
-- Usado em e-mail e nome de usuário: "Ana@Exemplo.com" e "ana@exemplo.com" são o mesmo e-mail.
create extension if not exists citext with schema extensions;

-- pgcrypto: gerador de bytes aleatórios seguros, para os tokens dos links de convite (R8).
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------------------------
-- Tipos enumerados: valores fixos, conferidos pelo próprio banco
-- (os mesmos valores dos tipos em src/data/ports.ts)
-- ---------------------------------------------------------------------------------------------

create type public.member_role as enum ('organizer', 'player');
create type public.member_status as enum ('active', 'inactive');
create type public.inactive_reason as enum ('left', 'removed', 'account_deleted');
create type public.invite_status as enum ('pending', 'accepted', 'declined', 'canceled');
create type public.deletion_target as enum ('group', 'group_modality');
create type public.deletion_status as enum ('pending', 'completed', 'canceled');
create type public.deletion_decision as enum ('confirm', 'refuse');
create type public.rating_change_reason as enum ('manual', 'attribute_added', 'scale_changed');

-- ---------------------------------------------------------------------------------------------
-- Gatilho de `updated_at` (data-model, "Carimbos de tempo")
-- Preenche `updated_at` automaticamente a cada UPDATE; o código nunca preenche à mão.
-- Aplicado às tabelas na migração 0006 (T021).
-- ---------------------------------------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
-- search_path vazio: a função só enxerga o que for escrito com o esquema completo
-- (proteção recomendada pelo Supabase contra funções "impostoras" em outros esquemas).
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function public.set_updated_at() is
  'Gatilho: atualiza updated_at a cada UPDATE (data-model, Carimbos de tempo).';

-- ---------------------------------------------------------------------------------------------
-- Nota padrão (research R11, FR-028, FR-029a)
--
--   default_rating(pct, min, max) = limitar( floor(pct × max / 100 + 0,5), min, max )
--
--   - "fração do valor máximo": 60% de 0–100 = 60; 60% de 0–5 = 3.
--   - floor(x + 0,5) arredonda o empate para CIMA (2,5 → 3), inclusive com números negativos
--     (o round() do Postgres arredondaria -2,5 para -3; por isso não é usado).
--   - O limite [min, max] garante, por exemplo, que 0% numa escala 1–5 dê 1, e não 0.
--   - Resultado sempre inteiro (FR-029a).
--
-- FONTE ÚNICA no banco: toda RPC que cria nota padrão DEVE chamar esta função.
-- A função `defaultRating` do domínio (src/domain/modality/scale.ts, T031) usa a MESMA fórmula,
-- e o teste de integração T035 confere que as duas dão o mesmo resultado.
-- ---------------------------------------------------------------------------------------------

create function public.default_rating(pct numeric, scale_min integer, scale_max integer)
returns integer
language sql
immutable -- mesma entrada → sempre a mesma saída (permite ao Postgres otimizar)
strict -- qualquer argumento nulo → resultado nulo
set search_path = ''
as $$
  select greatest(scale_min, least(scale_max, floor(pct * scale_max / 100 + 0.5)::integer));
$$;

comment on function public.default_rating(numeric, integer, integer) is
  'Nota padrão: floor(pct × max / 100 + 0,5) limitada a [min, max] (research R11). '
  'Fonte única no banco; idêntica a defaultRating do domínio (T031, conferido na T035).';
