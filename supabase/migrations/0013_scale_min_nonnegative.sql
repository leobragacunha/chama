-- =============================================================================================
-- 0013_scale_min_nonnegative.sql — Escala de notas começa em 0 ou mais (T033)
-- Referências: FR-029, FR-029a, research R11, data-model (group_modalities.scale_min).
--
-- Decidido em 2026-12-03: a conversão de notas usa "fração do MÁXIMO da escala" (R11). Com
-- scale_min >= 0 e scale_min < scale_max (0003), o máximo é sempre >= 1 e a conversão nunca divide
-- por zero. Escalas negativas também não fazem sentido para notas de jogador.
--
-- A mesma regra existe no domínio (src/domain/modality/config-schema.ts), que avisa antes, no campo
-- certo; esta restrição é a defesa final para quem escrever direto pela API.
--
-- Migração NOVA em vez de editar a 0003: migração publicada não se altera.
-- =============================================================================================

alter table public.group_modalities
  add constraint group_modalities_scale_min_nonnegative check (scale_min >= 0);
