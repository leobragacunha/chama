# Data Model: Grupos e membros (001)

**Data**: 2026-11-25 | **Spec**: [spec.md](spec.md) | **Research**: [research.md](research.md)

Banco: PostgreSQL (Supabase). Identificadores em inglês; textos de interface em pt-BR. Chaves
primárias `uuid`.

**Carimbos de tempo (todas as tabelas)**:
- `created_at timestamptz not null default now()` em todas as tabelas.
- `updated_at timestamptz not null default now()` em todas as tabelas cujas linhas mudam:
  `profiles`, `groups`, `group_modalities`, `group_modality_attributes`, `memberships`,
  `member_modality_profiles`, `ratings`, `direct_invites`, `deletion_requests`.
  Atualizado **automaticamente por gatilho** do banco a cada `UPDATE` (o código nunca preenche à mão).
- Tabelas só de inserção não têm `updated_at`: `rating_changes`, `deletion_request_responses`,
  `invite_links` (a revogação usa `revoked_at`) e o catálogo `modalities` (alterado só por migração).
- `updated_at` diz **quando** algo mudou; **quem** e **o quê** só são registrados para notas, em
  `rating_changes` (princípio V). Nada específico de
futsal é coluna fixa: o que é da modalidade vive em configuração (princípio II).

## Visão geral

```text
auth.users (Supabase)
     │ 0..1
     ▼
profiles ──< memberships >── groups ──< group_modalities >── modalities (catálogo)
                 │                         │
                 │                         ├──< group_modality_attributes
                 │                         │
                 └──< member_modality_profiles ──< ratings ──< rating_changes (auditoria)
groups ──< invite_links
groups ──< direct_invites >── profiles
groups ──< deletion_requests ──< deletion_request_responses >── memberships
```

## Entidades

### profiles — Conta (Usuário)
| Campo | Tipo | Regras |
|---|---|---|
| id | uuid PK | |
| auth_user_id | uuid, único, nulo | FK `auth.users(id)` ON DELETE SET NULL |
| name | text, nulo | obrigatório enquanto a conta existe (1–80 caracteres) |
| email | citext, único, nulo | obrigatório enquanto a conta existe; espelho do e-mail do Auth (FR-001, FR-002) |
| username | citext, único, nulo | opcional; 3–30 caracteres `[a-z0-9_.]`, sem "@" (FR-002, R6) |
| avatar_path | text, nulo | caminho no Storage |
| deleted_at | timestamptz, nulo | preenchido na exclusão de conta (FR-036) |

- Na exclusão de conta: `name`, `email`, `username`, `avatar_path` = nulo; `deleted_at` = agora.
  A interface mostra "usuário removido" quando `deleted_at` não é nulo.
- Somente o próprio usuário altera sua linha (FR-006). Futuro (BL-001): coluna `phone`, única.

### modalities — catálogo do sistema
| Campo | Tipo | Regras |
|---|---|---|
| id | uuid PK | |
| key | text, único | ex.: `futsal` |
| name | text | não editável pelos grupos (FR-026) |
| default_config | jsonb | configuração padrão validada pelo domínio (FR-025a) |
| is_available | boolean | só disponíveis aparecem na criação de grupo (FR-008) |

Semente (migração) de futsal: escala 0–100, nota padrão 60%, atributos técnica, passe,
finalização, defesa, físico e garra (peso 1), 3 times × 4 jogadores de linha, 12 vagas, até 2 goleiros.

### groups — Grupo
| Campo | Tipo | Regras |
|---|---|---|
| id | uuid PK | |
| name | text | obrigatório, 1–60 caracteres (FR-007) |
| description | text, nulo | até 280 caracteres |
| created_by | uuid FK profiles | |

- Privado: sem nenhuma forma de listagem para não membros (FR-011, FR-023).
- Exclusão física em cascata (FR-034), apenas via pedido de exclusão concluído.

### group_modalities — Modalidade do grupo (configuração própria)
| Campo | Tipo | Regras |
|---|---|---|
| id | uuid PK | |
| group_id | uuid FK groups ON DELETE CASCADE | |
| modality_id | uuid FK modalities | |
| scale_min | int | `scale_min >= 0` e `scale_min < scale_max` (logo `scale_max >= 1`: a conversão "fração do máximo", research R11, nunca divide por zero) |
| scale_max | int | |
| default_rating_pct | numeric(5,2) | 0–100; padrão 60 |
| usual_location | text, nulo | |
| usual_schedule | text, nulo | texto livre no MVP (ex.: "quartas, 20h") |
| settings | jsonb | parâmetros de partida (times, jogadores por time, vagas, máx. goleiros) — validados pelo esquema da modalidade |

- Único `(group_id, modality_id)`. No MVP, regra de aplicação: exatamente 1 por grupo (FR-008);
  a tabela já suporta várias.
- Criada copiando `modalities.default_config` (FR-025).

### group_modality_attributes — Atributos configurados
| Campo | Tipo | Regras |
|---|---|---|
| id | uuid PK | |
| group_modality_id | uuid FK ON DELETE CASCADE | |
| key | text | único por modalidade do grupo |
| label | text | exibido em pt-BR |
| weight | numeric(6,3) | > 0 |
| position | text | posição avaliada (MVP: `linha`) |
| sort_order | int | |

- Excluir um atributo apaga suas notas em cascata (FR-027). Recriar com o mesmo nome gera **novo**
  `id` (caso-limite da spec).

### memberships — Membro (vínculo conta ↔ grupo)
| Campo | Tipo | Regras |
|---|---|---|
| id | uuid PK | |
| group_id | uuid FK groups ON DELETE CASCADE | |
| profile_id | uuid FK profiles | |
| role | enum `organizer` \| `player` | |
| status | enum `active` \| `inactive` | |
| inactive_reason | enum `left` \| `removed` \| `account_deleted`, nulo | |
| joined_at / left_at | timestamptz | |

- Único `(group_id, profile_id)`: voltar ao grupo **reativa** a mesma linha (FR-015, FR-037).
- `inactive_reason = removed` bloqueia entrada por link (FR-018); `left` não bloqueia.
- Invariante (gatilho): cada grupo tem ≥ 1 membro `active` com `role = organizer` (FR-010).

**Transições de estado**

```text
(convite aceito) ──► active ──sair──► inactive(left) ──link válido──► active
                       │
                       ├──remover──► inactive(removed) ──convite direto aceito──► active
                       └──conta excluída──► inactive(account_deleted)  (definitivo)
```

### member_modality_profiles — Participação na modalidade
| Campo | Tipo | Regras |
|---|---|---|
| id | uuid PK | |
| membership_id | uuid FK ON DELETE CASCADE | |
| group_modality_id | uuid FK ON DELETE CASCADE | |
| position | text | MVP: `linha` |
| is_unrated | boolean | sinalização "não avaliado" (FR-028) |

- Único `(membership_id, group_modality_id)`. Preservado quando o membro fica inativo (FR-037).

### ratings — Nota por atributo
| Campo | Tipo | Regras |
|---|---|---|
| id | uuid PK | |
| member_modality_profile_id | uuid FK ON DELETE CASCADE | |
| attribute_id | uuid FK group_modality_attributes ON DELETE CASCADE | |
| value | int | dentro de `[scale_min, scale_max]` (FR-029a) |
| updated_by | uuid FK profiles, nulo | nulo quando gerado pelo sistema |

- Único `(member_modality_profile_id, attribute_id)` — vale a mais recente (princípio V).
- Criada com a nota padrão para novos membros e para todos quando um atributo é adicionado
  (FR-028). Convertida quando a escala muda (FR-029). Também aplicada a perfis inativos.

### rating_changes — Auditoria de notas (princípio V)
| Campo | Tipo | Regras |
|---|---|---|
| id | uuid PK | |
| rating_id | uuid, nulo | sem FK rígida (o log sobrevive à exclusão de um atributo) |
| member_modality_profile_id | uuid | |
| attribute_key | text | |
| old_value / new_value | int, nulo | |
| changed_by | uuid, nulo | nulo = sistema |
| reason | enum `manual` \| `attribute_added` \| `scale_changed` \| `member_joined` | `member_joined`: notas padrão de quem entra no grupo (criador ou convite) — migração 0014 |
| changed_at | timestamptz | |

- Gravada por gatilho; somente leitura para membros do grupo.

### invite_links — Link de convite
| Campo | Tipo | Regras |
|---|---|---|
| id | uuid PK | |
| group_id | uuid FK ON DELETE CASCADE | |
| token | text, único | ≥ 128 bits de entropia (R8) |
| created_by | uuid FK profiles | organizador |
| revoked_at | timestamptz, nulo | revogado = não nulo (FR-013) |

### direct_invites — Convite direto
| Campo | Tipo | Regras |
|---|---|---|
| id | uuid PK | |
| group_id | uuid FK ON DELETE CASCADE | |
| invitee_profile_id | uuid FK profiles | |
| role | enum `organizer` \| `player` | definido pelo organizador (FR-017) |
| invited_by | uuid FK profiles | |
| status | enum `pending` \| `accepted` \| `declined` \| `canceled` | |

- No máximo um `pending` por `(group_id, invitee_profile_id)`. Aceitar desfaz o bloqueio de removido.

### deletion_requests / deletion_request_responses — Pedido de exclusão
| Campo | Tipo | Regras |
|---|---|---|
| id | uuid PK | |
| group_id | uuid FK ON DELETE CASCADE | |
| target | enum `group` \| `group_modality` | |
| group_modality_id | uuid, nulo | obrigatório quando `target = group_modality` |
| requested_by | uuid FK memberships | |
| status | enum `pending` \| `completed` \| `canceled` | |

Respostas: `(deletion_request_id, membership_id)` único, `decision` enum `confirm` \| `refuse`.
Quem solicita recebe automaticamente `confirm`.

- No máximo um pedido `pending` por alvo.
- Conclusão quando todos os organizadores **ativos atuais** têm `confirm`; qualquer `refuse`
  cancela; o solicitante pode cancelar (spec, Assumptions).
- Bloqueado para a única modalidade do grupo no MVP (FR-035).

## Regras de acesso (RLS) — resumo

| Recurso | Ler | Escrever |
|---|---|---|
| profiles | o próprio; nome/foto de quem divide um grupo ativo com você | só o próprio |
| groups, group_modalities, attributes | membros ativos | organizadores (config); criação por qualquer usuário logado |
| memberships | membros ativos do grupo | via RPC (convite, sair, remover, promover) |
| ratings, rating_changes | membros ativos do grupo (notas são visíveis a todos — princípio V) | ratings: organizadores; rating_changes: só gatilho |
| invite_links | organizadores | organizadores |
| direct_invites | organizadores do grupo e a pessoa convidada | organizadores criam; convidado responde |
| deletion_requests | organizadores | via RPC |

E-mail de outros membros **não** é exposto a ninguém além do próprio dono.

Exceção de leitura (constituição v2.4.0, princípio V): quem tem um convite válido vê **apenas o
nome do grupo**, e só por meio das RPCs `preview_invite` (link não revogado) e da listagem de
convites diretos pendentes. Nenhuma política de RLS concede leitura direta de `groups` a não membros.
