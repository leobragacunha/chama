# Roadmap

Cada fase só começa quando a anterior estiver **validada com um grupo real**.

## Fase 1 — MVP: Futsal, jogadores de linha

| Feature | Spec Kit input | Depende de |
|---------|----------------|------------|
| 001 Grupos e membros | `speckit-inputs/001-grupos-e-membros.md` | — |
| 002 Partidas e confirmação de presença | `speckit-inputs/002-partidas-e-presenca.md` | 001 |
| 003 Avaliação de atributos dos jogadores | `speckit-inputs/003-avaliacao-jogadores.md` | 001 |
| 004 Divisão equilibrada de times | `speckit-inputs/004-divisao-de-times.md` | 002, 003 |

**Critério de saída da Fase 1:** pelo menos um grupo real usando o app por 4 partidas seguidas, fechando a lista e dividindo os times sem recorrer ao WhatsApp.

## Fase 2 — Refinamento do futsal

- Goleiros: marcar jogador como goleiro, avaliar com atributos próprios, distribuir um goleiro por time.
- Lista de espera automática e promoção quando alguém desiste.
- Lembretes / notificações de confirmação.
- Registro de resultado da partida (placar simples).
- Ajuste de notas a partir dos resultados (os times "equilibrados" realmente ficaram equilibrados?).

## Fase 3 — Gamificação

- Histórico de partidas e presença (assiduidade).
- Estatísticas individuais (vitórias, gols, MVP da rodada por votação).
- Conquistas, sequências e rankings internos do grupo.

## Fase 4 — Multiesporte

Adicionar modalidades **como configuração**, não como código novo:

| Modalidade | Jogadores por time | Posições a considerar | Observações |
|------------|-------------------|-----------------------|-------------|
| Futebol de campo / society | 7–11 | goleiro, defesa, meio, ataque | Balanceamento por posição ganha importância |
| Vôlei | 6 (ou 4 na quadra de areia) | levantador, ponteiro, central, oposto, líbero | Atributos bem diferentes (saque, recepção, bloqueio) |
| Basquete | 5 (ou 3x3) | armador, ala, pivô | Altura pode ser atributo relevante |
| Futevôlei | 2 | — | Duplas: balanceamento vira "formação de pares" |

## Fase 5+ (ideias soltas)

- Rateio de custos da quadra.
- Grupos abertos / encontrar jogadores para completar time.
- Integração com reserva de quadras.
