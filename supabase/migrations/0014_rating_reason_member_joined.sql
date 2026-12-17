-- =============================================================================================
-- 0014_rating_reason_member_joined.sql — Motivo de auditoria para as notas de quem ENTRA no grupo
-- Referências: princípio V (avaliações auditáveis), FR-028, data-model (ratings, rating_changes),
-- 0011_rating_audit.sql. Decisão do desenvolvedor em 2026-12-12 (durante a T050).
--
-- Quem entra num grupo (o criador, em create_group — T052; quem aceita convite — US3) recebe a nota
-- padrão em cada atributo. Essas notas são do SISTEMA: o gatilho da 0011 deixa ratings.updated_by
-- nulo para qualquer motivo diferente de 'manual', e rating_changes guarda o motivo. Nenhum dos
-- motivos existentes descrevia esse caso ('attribute_added' é atributo novo para todos;
-- 'scale_changed' é conversão de escala).
--
-- Uso, nas RPCs, antes de gravar as notas padrão do membro:
--     perform set_config('chama.rating_change_reason', 'member_joined', true);
--
-- Observação: um valor novo de enum só pode ser USADO depois que a transação que o criou termina;
-- por isso ele vive numa migração própria, antes das RPCs que o usam.
-- =============================================================================================

alter type public.rating_change_reason add value if not exists 'member_joined';
