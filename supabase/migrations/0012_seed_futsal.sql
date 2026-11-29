-- =============================================================================================
-- 0012_seed_futsal.sql — Futsal no catálogo de modalidades, como DADO (T027)
-- Referências: FR-025a (configuração padrão de futsal), FR-008, princípio II, research R10.
--
-- Princípio II: nada de futsal no código. Escala, nota padrão, atributos e formato da partida
-- são DADOS. Um esporte novo = um novo registro no catálogo, com o mesmo formato.
--
-- FONTE: supabase/catalog/futsal.json. O conteúdo abaixo é uma CÓPIA EXATA daquele arquivo
-- (uma migração não lê arquivos do projeto). O teste de integração T035 confere que as duas
-- cópias são iguais. Para mudar o padrão do futsal: altere o arquivo E crie uma migração NOVA que
-- atualize esta linha (nunca edite esta migração depois de publicada).
--
-- FR-025a: escala 0–100 com nota padrão 60; atributos de linha técnica, passe, finalização,
-- defesa, físico e garra, todos com peso 1; 3 times de 4 jogadores de linha (12 vagas);
-- até 2 goleiros por partida, fora do balanceamento.
-- =============================================================================================

insert into public.modalities (key, name, is_available, default_config)
values (
  'futsal',
  'Futsal',
  true, -- única modalidade disponível no MVP (FR-008)
  $json$
{
  "scale": { "min": 0, "max": 100 },
  "defaultRatingPct": 60,
  "attributes": [
    { "key": "tecnica", "label": "Técnica", "weight": 1, "position": "linha", "sortOrder": 1 },
    { "key": "passe", "label": "Passe", "weight": 1, "position": "linha", "sortOrder": 2 },
    {
      "key": "finalizacao",
      "label": "Finalização",
      "weight": 1,
      "position": "linha",
      "sortOrder": 3
    },
    { "key": "defesa", "label": "Defesa", "weight": 1, "position": "linha", "sortOrder": 4 },
    { "key": "fisico", "label": "Físico", "weight": 1, "position": "linha", "sortOrder": 5 },
    { "key": "garra", "label": "Garra", "weight": 1, "position": "linha", "sortOrder": 6 }
  ],
  "settings": {
    "teamCount": 3,
    "playersPerTeam": 4,
    "slotsPerMatch": 12,
    "maxGoalkeepers": 2
  }
}
  $json$::jsonb
);
