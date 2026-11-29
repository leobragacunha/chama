---
description: "Lista de tarefas da feature 001 — Grupos e membros"
---

# Tasks: Grupos e membros

**Input**: Design documents from `specs/001-groups-members/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: INCLUÍDOS. A constituição (princípio VII) exige testes antes de uma regra ser considerada
pronta, e o plano adota TDD (research R14). Em cada história: escrever os testes primeiro, vê-los
falhar (vermelho), implementar (verde), refatorar.

**Organization**: tarefas agrupadas por história de usuário (US1–US11 da spec), para que cada uma
seja implementada e testada de forma independente.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: história de usuário da spec (US1…US11)
- Caminhos relativos à raiz do repositório (projeto único: `src/`, `supabase/`, `tests/`)

## Regras que valem para TODAS as tarefas

- Nenhum arquivo fora de `src/data/supabase/` importa `@supabase/supabase-js` (lint, T004).
- `src/domain/` não importa React, Supabase nem nada de `src/app/` ou `src/data/`.
- Nenhuma regra de futsal no código: atributos, escala, times e vagas vêm da configuração (princípio II).
- Textos de interface em pt-BR em `src/app/strings/pt-BR.ts`; identificadores em inglês.
- Erros sempre como `DomainError` com os códigos de [contracts/data-layer.md](contracts/data-layer.md).
- Toda tabela que muda tem `updated_at` mantido por gatilho (data-model, "Carimbos de tempo").

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: inicializar o projeto e confirmar os riscos externos antes de investir no código.

- [X] T001 Spike de riscos externos (research R3, R6, R7): confirmar (a) política de pausa do Supabase gratuito, (b) limite de tentativas de login quando chamado por Edge Function, (c) restrições do SMTP padrão do Supabase e cadastro de remetente gratuito no Brevo; registrar conclusões e ajustes necessários em specs/001-groups-members/spike-notes.md
- [X] T002 Inicializar projeto Vite + React 19 + TypeScript em modo estrito (`"strict": true`) com React Router e TanStack Query em package.json, tsconfig.json, vite.config.ts, index.html, src/main.tsx
- [X] T003 [P] Configurar Tailwind CSS v4 e shadcn/ui (components.json, src/index.css) com tokens da marca de assets/colors.json — flame `#FF4F1A` (primária), ink `#15161C` (texto claro/fundo escuro), cream `#F5F1EA` (fundo claro/texto escuro)
- [X] T004 [P] Configurar ESLint + Prettier em eslint.config.js e .prettierrc, com regra `no-restricted-imports` bloqueando `@supabase/supabase-js` fora de `src/data/supabase/**` e bloqueando imports de `react`, `src/app/**` e `src/data/**` dentro de `src/domain/**`
- [X] T005 [P] Configurar Vitest com projetos separados `unit`, `property` e `integration` em vitest.config.ts, instalar fast-check, e scripts `test`, `test:unit`, `test:integration` em package.json
- [X] T006 [P] Configurar Playwright em playwright.config.ts (navegadores Chromium e WebKit móvel) e script `test:e2e` em package.json
- [X] T007 Inicializar Supabase local em supabase/config.jsonc: confirmação de e-mail no cadastro DESATIVADA (research R7), URL de redirecionamento para `/redefinir-senha`, servidor de e-mail local habilitado (nota: o Supabase CLI 3.x gera `config.jsonc` no lugar do antigo `config.toml`)
- [X] T008 [P] Criar .env.example (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) e garantir `.env.local`, `supabase/.temp` e `supabase/.branches` no .gitignore (nota: usa a chave publicável `sb_publishable_...`, que substitui a antiga "anon key")
- [X] T009 [P] Configurar PWA com vite-plugin-pwa em vite.config.ts: manifesto em pt-BR, nome "Chama", ícones de assets/app-icon/ e assets/favicon/, `theme_color` `#FF4F1A`, `background_color` `#F5F1EA`
- [X] T010 [P] Copiar assets/fonts/BricolageGrotesque-Bold.ttf (e a licença OFL.txt) para public/fonts/ e declarar `@font-face` para títulos em src/index.css

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: esquema do banco, segurança base, contratos e regras de domínio usadas por várias histórias.

**⚠️ CRITICAL**: nenhuma história começa antes desta fase terminar.

### Contratos e erros

- [X] T011 [P] Criar `DomainError` e a lista fechada de códigos (`INVALID_CREDENTIALS`, `EMAIL_TAKEN`, `USERNAME_TAKEN`, `VALIDATION_FAILED`, `NOT_A_MEMBER`, `FORBIDDEN`, `LAST_ORGANIZER`, `SOLE_ORGANIZER`, `INVITE_INVALID`, `MEMBER_REMOVED`, `ALREADY_MEMBER`, `ONLY_MODALITY`, `DELETION_PENDING`) em src/domain/errors.ts
- [X] T012 [P] Declarar as portas `AuthPort`, `AccountPort`, `GroupPort`, `MembershipPort`, `InvitePort`, `ModalityConfigPort`, `DeletionPort` e seus tipos exatamente como em contracts/data-layer.md, em src/data/ports.ts
- [X] T013 Criar o cliente Supabase (lê `VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY`) em src/data/supabase/client.ts
- [X] T014 Mapear erros do Postgres/Auth/Edge Functions para `DomainError` (inclui violação de unicidade de `email` → `EMAIL_TAKEN` e de `username` → `USERNAME_TAKEN`) em src/data/supabase/errors.ts
- [X] T015 Criar o registro de adaptadores (fábrica que entrega as implementações Supabase das portas, para trocar por outro back-end no futuro) em src/data/index.ts

### Esquema do banco (migrações)

- [X] T016 Migração base: extensões `citext` e `pgcrypto`, enums (`member_role` organizer|player, `member_status` active|inactive, `inactive_reason` left|removed|account_deleted, `invite_status` pending|accepted|declined|canceled, `deletion_target` group|group_modality, `deletion_status` pending|completed|canceled, `deletion_decision` confirm|refuse, `rating_change_reason` manual|attribute_added|scale_changed), função de gatilho `set_updated_at()` e a função SQL única `default_rating(pct, scale_min, scale_max)` (mesma fórmula de `defaultRating` do domínio — research R11; todas as RPCs que criam notas padrão DEVEM usá-la) em supabase/migrations/0001_base.sql
- [X] T017 Migração de tabelas de conta e catálogo: `profiles` (`name` 1–80 caracteres; `email` citext único; `username` citext único opcional, 3–30 caracteres `[a-z0-9_.]` sem "@"; `auth_user_id` único, FK `auth.users` ON DELETE SET NULL; `avatar_path`; `deleted_at`) e `modalities` (`key` único, `name`, `default_config` jsonb, `is_available`) com `created_at`/`updated_at` conforme data-model, em supabase/migrations/0002_accounts_catalog.sql
- [X] T018 Migração de tabelas de grupo: `groups` (`name` 1–60, `description` até 280), `group_modalities` (`scale_min < scale_max`, `default_rating_pct` 0–100, `usual_location`, `usual_schedule`, `settings` jsonb, único `(group_id, modality_id)`), `group_modality_attributes` (`key` único por modalidade do grupo, `weight` > 0, `position`, `sort_order`), todas com ON DELETE CASCADE a partir de `groups`, em supabase/migrations/0003_groups.sql
- [X] T019 Migração de tabelas de membros e notas: `memberships` (único `(group_id, profile_id)`, `role`, `status`, `inactive_reason`, `joined_at`, `left_at`), `member_modality_profiles` (único `(membership_id, group_modality_id)`, `position`, `is_unrated`), `ratings` (único `(member_modality_profile_id, attribute_id)`, `value` int dentro de `[scale_min, scale_max]`, `updated_by`), `rating_changes` (sem FK rígida para `rating_id`), em supabase/migrations/0004_members_ratings.sql
- [X] T020 Migração de tabelas de convites e exclusões: `invite_links` (`token` único, `revoked_at`), `direct_invites` (no máximo um `pending` por `(group_id, invitee_profile_id)`), `deletion_requests` (no máximo um `pending` por alvo; `group_modality_id` obrigatório quando `target = group_modality`), `deletion_request_responses` (único `(deletion_request_id, membership_id)`), em supabase/migrations/0005_invites_deletions.sql
- [X] T021 Aplicar gatilho `set_updated_at()` em `profiles`, `groups`, `group_modalities`, `group_modality_attributes`, `memberships`, `member_modality_profiles`, `ratings`, `direct_invites`, `deletion_requests` em supabase/migrations/0006_updated_at_triggers.sql
- [X] T022 Criar perfil automaticamente ao cadastrar no Auth (gatilho em `auth.users` que cria `profiles` com `name`, `email` e `username` dos metadados) e manter `profiles.email` sincronizado com o Auth, em supabase/migrations/0007_profile_sync.sql (nota: inclui a RPC `username_available`, porque o Auth esconde o motivo quando o gatilho falha por nome de usuário repetido — devolve `AuthRetryableFetchError` 500 sem código; decisão do desenvolvedor: conferir antes do cadastro)
- [X] T023 Criar funções auxiliares de segurança `is_active_member(group_id)` e `is_organizer(group_id)` (SECURITY DEFINER, `search_path` fixo) em supabase/migrations/0008_rls_helpers.sql (nota: ficam no esquema `private`, não exposto pela API — use `private.is_active_member(...)`, `private.is_organizer(...)` e `private.current_profile_id()` nas políticas e RPCs)
- [X] T024 Habilitar RLS em todas as tabelas e criar as políticas da tabela "Regras de acesso" do data-model (e-mail de outros membros nunca exposto; `rating_changes` somente leitura; escrita em `memberships` só via RPC) em supabase/migrations/0009_rls_policies.sql (notas: privilégios por coluna — `profiles.email` e `auth_user_id` não saem pela API, nem para o dono; escritas diretas só em `profiles` (name, username, avatar_path), `groups` (name, description) e `ratings` (value); o resto via RPC `SECURITY DEFINER`, inclusive criar grupo; o adaptador deve listar colunas, nunca `select('*')` em `profiles`; tabela nova exige revogar os privilégios padrão e criar políticas)
- [X] T025 Gatilho de invariante: todo grupo mantém ≥ 1 membro `active` com `role = organizer` (bloqueia UPDATE/DELETE que violaria, com erro mapeável para `LAST_ORGANIZER`) em supabase/migrations/0010_organizer_invariant.sql
- [X] T026 Gatilho de auditoria de notas: a cada INSERT/UPDATE em `ratings`, gravar em `rating_changes` quem (`auth.uid()` ou nulo), quando, valor anterior, valor novo, `attribute_key` e `reason` (lida de configuração de sessão, padrão `manual`) em supabase/migrations/0011_rating_audit.sql (da T024: o gatilho precisa ser `SECURITY DEFINER`, pois ninguém tem permissão de escrever em `rating_changes`; e deve preencher `ratings.updated_by` com o perfil logado, pois a API não permite preenchê-lo à mão)
- [X] T027 Criar a configuração padrão de futsal como dados em supabase/catalog/futsal.json (escala 0–100, nota padrão 60%, atributos `tecnica`, `passe`, `finalizacao`, `defesa`, `fisico`, `garra` com peso 1 e posição `linha`, 3 times × 4 jogadores de linha, 12 vagas, até 2 goleiros) e a migração que a insere em `modalities` em supabase/migrations/0012_seed_futsal.sql
- [X] T028 [P] Dados de desenvolvimento (2 usuários, 1 grupo com organizador e jogador) em supabase/seed.sql

### Regras de domínio compartilhadas (TDD)

- [ ] T029 [P] Testes de unidade (escrever antes, devem falhar) de `defaultRating` e `convertRating` com os exemplos da spec: 60% de 0–100 = 60; 60% de 0–5 = 3; 60/100 → 3/5; 70/100 → 4/5; empate arredonda para cima; resultado sempre inteiro e limitado a `[min, max]`, em tests/unit/domain/modality/scale.test.ts
- [ ] T030 [P] Testes de propriedade (fast-check) para escalas e notas aleatórias: resultado sempre inteiro dentro da escala de destino; converter para a mesma escala não muda a nota; nota padrão sempre dentro da faixa, em tests/property/modality/scale.property.test.ts
- [ ] T031 Implementar `defaultRating(pct, scale)` e `convertRating(value, from, to)` = `clamp(roundHalfUp(value / from.max × to.max), to.min, to.max)` (research R11) em src/domain/modality/scale.ts
- [ ] T032 [P] Testes de unidade do esquema de configuração (rejeita `scale_min >= scale_max`, peso ≤ 0, chave de atributo repetida, `default_rating_pct` fora de 0–100; aceita a configuração de supabase/catalog/futsal.json) em tests/unit/domain/modality/config-schema.test.ts
- [ ] T033 Implementar o esquema Zod genérico de configuração de modalidade (sem nenhum valor de futsal fixo no código) em src/domain/modality/config-schema.ts

### Infraestrutura de testes e da aplicação

- [ ] T034 Criar utilitários de teste de integração: criar usuários de teste, obter clientes autenticados por usuário, cliente de serviço para preparar dados e limpeza entre testes, em tests/integration/helpers/supabase.ts
- [ ] T035 [P] Testes de integração da base: catálogo contém futsal disponível e sua configuração passa no esquema do domínio (T033); o `default_config` gravado no banco é IGUAL ao conteúdo de supabase/catalog/futsal.json (a migração 0012 é uma cópia do arquivo — T027); a função SQL `default_rating()` devolve o mesmo valor que `defaultRating` do domínio para uma amostra de percentuais e escalas (0–100, 0–5, 1–5, 1–10), em tests/integration/catalog/base.test.ts
- [ ] T036 [P] Criar o módulo de textos pt-BR (incluindo a mensagem de cada código de `DomainError`) em src/app/strings/pt-BR.ts
- [ ] T037 Montar o shell da aplicação: provedores (TanStack Query, sessão), roteador com as rotas de contracts/routes-and-functions.md como páginas vazias, e componente de rota protegida que redireciona para `/entrar` preservando o destino, em src/app/routes/index.tsx e src/app/components/RequireSession.tsx
- [ ] T038 Criar o hook de sessão sobre `AuthPort.onSessionChange` em src/app/hooks/useSession.ts

**Checkpoint**: banco, segurança base, domínio de escala/configuração e shell prontos — as histórias podem começar.

---

## Phase 3: User Story 1 - Criar conta e acessar o app (Priority: P1) 🎯 MVP

**Goal**: cadastro com nome, e-mail e senha (nome de usuário e foto opcionais), login por e-mail ou nome de usuário, recuperação de senha por e-mail.

**Independent Test**: criar conta, sair, entrar com e-mail e com nome de usuário, errar a senha (mensagem genérica) e recuperar a senha pelo e-mail capturado no servidor local.

### Tests for User Story 1 ⚠️ (escrever primeiro, devem falhar)

- [ ] T039 [P] [US1] Testes de unidade de validação de cadastro: `name` obrigatório 1–80; `email` obrigatório e válido; `username` opcional 3–30 caracteres `[a-z0-9_.]` sem "@"; senha obrigatória (sem regra própria de tamanho ou complexidade no MVP — vale o mínimo do provedor; ver BL-007), em tests/unit/domain/account/validation.test.ts
- [ ] T040 [P] [US1] Testes de integração: cadastro cria `profiles`; e-mail e nome de usuário únicos sem diferenciar maiúsculas (`EMAIL_TAKEN`, `USERNAME_TAKEN`); login pela função `login` com nome de usuário e com e-mail; credencial errada devolve `INVALID_CREDENTIALS` idêntico para usuário inexistente e senha errada, em tests/integration/auth/signup-login.test.ts
- [ ] T041 [P] [US1] Teste E2E: cadastro → sair → entrar com nome de usuário → "esqueci a senha" → abrir e-mail no servidor local → redefinir → entrar com a nova senha, em tests/e2e/account-auth.spec.ts

### Implementation for User Story 1

- [ ] T042 [P] [US1] Implementar validação de cadastro e de nome de usuário em src/domain/account/validation.ts
- [ ] T043 [US1] Edge Function `login`: recebe `{ identifier, password }`; se não contiver "@", resolve o e-mail pelo `username` no servidor; autentica chamando o Auth com a chave secreta (só no servidor) e o cabeçalho `Sb-Forwarded-For` com o IP real do cliente, para o limite de tentativas valer por usuário e não pelo IP da função (spike-notes, item b); devolve a sessão; qualquer falha responde a mesma mensagem genérica (research R6) em supabase/functions/login/index.ts
- [ ] T044 [US1] Implementar `AuthPort` (signUp — que chama a RPC `username_available` ANTES de criar a conta e lança `USERNAME_TAKEN` se o nome estiver em uso (T022) —, signIn via função `login`, signOut, requestPasswordReset sempre com sucesso aparente, completePasswordReset, currentSession, onSessionChange) em src/data/supabase/auth.ts
- [ ] T045 [P] [US1] Modelo de e-mail de recuperação de senha em pt-BR em supabase/templates/recovery.html, referenciado em supabase/config.jsonc (vale no ambiente local; em produção, o modelo só pode ser editado depois de configurar o SMTP do Brevo — spike-notes, item c)
- [ ] T046 [P] [US1] Página de cadastro (nome, e-mail, senha, nome de usuário opcional; erros por campo) em src/app/routes/signup.tsx
- [ ] T047 [P] [US1] Página de login (campo único "e-mail ou nome de usuário" + senha) em src/app/routes/login.tsx
- [ ] T048 [P] [US1] Páginas de recuperação e redefinição de senha em src/app/routes/forgot-password.tsx e src/app/routes/reset-password.tsx

**Checkpoint**: US1 funcional e testável sozinha.

---

## Phase 4: User Story 2 - Criar um grupo (Priority: P1)

**Goal**: usuário logado cria grupo com nome, descrição opcional e modalidade (só futsal), com a configuração padrão, e vira organizador.

**Independent Test**: criar grupo e verificar futsal com a configuração padrão (FR-025a) e o criador como organizador; tentar sem nome e sem modalidade.

### Tests for User Story 2 ⚠️

- [ ] T049 [P] [US2] Testes de unidade de validação de grupo: `name` obrigatório 1–60; `description` até 280; modalidade obrigatória, em tests/unit/domain/group/validation.test.ts
- [ ] T050 [P] [US2] Testes de integração de `create_group`: cria grupo, `group_modalities` copiado do `default_config`, 6 atributos, criador `organizer`/`active`, perfil de modalidade com notas padrão; recusa modalidade indisponível; listagem só mostra modalidades disponíveis, em tests/integration/groups/create-group.test.ts

### Implementation for User Story 2

- [ ] T051 [P] [US2] Implementar validação de grupo em src/domain/group/validation.ts
- [ ] T052 [US2] RPC `create_group(name, description, modality_id)` transacional (grupo + modalidade do grupo + atributos + membro organizador + perfil de modalidade com nota padrão calculada por `default_rating()`), em supabase/migrations/0013_rpc_create_group.sql
- [ ] T053 [US2] Implementar `GroupPort` (listAvailableModalities, createGroup, listMyGroups, getGroup, updateGroup) em src/data/supabase/groups.ts
- [ ] T054 [US2] Hooks de grupo sobre a porta em src/app/hooks/useGroups.ts
- [ ] T055 [P] [US2] Página "Novo grupo" (nome, descrição, modalidade com futsal como única opção) em src/app/routes/group-new.tsx
- [ ] T056 [P] [US2] Página inicial do grupo em src/app/routes/group-home.tsx

**Checkpoint**: US1 + US2 funcionam de forma independente.

---

## Phase 5: User Story 3 - Convidar amigos por link (Priority: P1)

**Goal**: organizador gera e revoga links; quem abre o link passa por cadastro/login e confirma a entrada como jogador.

**Independent Test**: gerar link e abrir com (a) pessoa sem conta, (b) com conta deslogada, (c) logada não membro, (d) membro; revogar e abrir de novo; removido e quem saiu tentando voltar.

### Tests for User Story 3 ⚠️

- [ ] T057 [P] [US3] Testes de unidade das transições de estado do membro (entrar, sair → `inactive(left)`, remover → `inactive(removed)`, voltar por link só se não removido, conta excluída é definitiva) em tests/unit/domain/membership/transitions.test.ts
- [ ] T058 [P] [US3] Testes de integração dos links: só organizador cria/revoga; token com ≥ 128 bits; `accept_invite_link` com link revogado → `INVITE_INVALID`; removido → `MEMBER_REMOVED`; já membro → sem novo vínculo; quem saiu → reativa com notas preservadas; novo membro → `player` com nota padrão igual a `defaultRating` do domínio e `is_unrated = true`; `preview_invite` com token válido devolve **apenas o nome do grupo** (nenhum membro, nota ou configuração) e com token revogado não devolve nada, em tests/integration/invites/invite-links.test.ts
- [ ] T059 [P] [US3] Teste E2E: organizador gera link; em contexto anônimo, abrir link → cadastro → volta para a confirmação → confirmar → ver o grupo; e, logado com outra conta, abrir o link → a confirmação mostra a conta atual → trocar de conta → confirmar com a conta certa, em tests/e2e/invite-link.spec.ts

### Implementation for User Story 3

- [ ] T060 [P] [US3] Implementar transições de estado do membro em src/domain/membership/transitions.ts
- [ ] T061 [US3] RPCs `create_invite_link`, `revoke_invite_link`, `preview_invite(token)` e `accept_invite_link(token)` (bloqueio de removidos, reativação, criação de perfil de modalidade e notas padrão via `default_rating()` para quem entra pela primeira vez; `preview_invite` expõe apenas o nome do grupo — constituição, princípio V) em supabase/migrations/0014_rpc_invite_links.sql
- [ ] T062 [US3] Implementar a parte de links de `InvitePort` (createInviteLink, listInviteLinks, revokeInviteLink, previewInvite, acceptInviteLink) em src/data/supabase/invites.ts
- [ ] T063 [US3] Página `/convite/:token`: exibe apenas o nome do grupo, encaminha para cadastro/login preservando o token, confirmação em 1 toque e recusa; se já houver sessão, mostra com qual conta a pessoa entrará e oferece "trocar de conta" (sair e voltar ao convite); mensagens de link inválido e de removido, em src/app/routes/invite.tsx
- [ ] T064 [US3] Fazer cadastro e login voltarem para o destino preservado (token) em src/app/routes/signup.tsx e src/app/routes/login.tsx
- [ ] T065 [P] [US3] Página de gestão de links (gerar, copiar/compartilhar, revogar) para organizadores em src/app/routes/group-invites.tsx

**Checkpoint**: US1–US3 entregam o fluxo principal de entrada.

---

## Phase 6: User Story 4 - Ver membros do grupo (Priority: P1)

**Goal**: membro vê a lista de membros ativos com papel; não membro não vê nada.

**Independent Test**: abrir a lista como membro; tentar acessar como não membro.

### Tests for User Story 4 ⚠️

- [ ] T066 [P] [US4] Testes de integração de visibilidade (SC-007): não membro não lê nenhuma linha de `groups`, `memberships`, `group_modalities`, `ratings`, `rating_changes` nem `invite_links` do grupo; membro lê só membros ativos e papéis; e-mail de outro membro nunca é retornado; um usuário logado NÃO consegue se inserir em `memberships` (nem alterar o próprio papel) diretamente, sem passar por convite (FR-012), em tests/integration/rls/visibility.test.ts

### Implementation for User Story 4

- [ ] T067 [US4] Implementar `MembershipPort.listMembers` e `getMember` em src/data/supabase/memberships.ts
- [ ] T068 [US4] Hooks de membros em src/app/hooks/useMembers.ts
- [ ] T069 [P] [US4] Página de lista de membros com papel e sinalização "não avaliado" em src/app/routes/group-members.tsx
- [ ] T070 [US4] Página "sem acesso" para grupo inexistente ou de que não é membro (sem revelar se o grupo existe) em src/app/routes/no-access.tsx

**Checkpoint**: todas as histórias P1 prontas — MVP utilizável.

---

## Phase 7: User Story 5 - Gerenciar membros e papéis (Priority: P2)

**Goal**: organizador convida diretamente, promove/rebaixa, edita participação e remove membros (inclusive outros organizadores).

**Independent Test**: convidar diretamente como organizador, rebaixar, editar participação, remover; jogador não consegue nada disso.

### Tests for User Story 5 ⚠️

- [ ] T071 [P] [US5] Testes de unidade de permissões (quem pode promover, rebaixar, remover, editar participação e configurar; organizador nunca edita dados de conta) em tests/unit/domain/group/permissions.test.ts
- [ ] T072 [P] [US5] Testes de integração de papéis e remoção: jogador recebe `FORBIDDEN`; último organizador não é rebaixado nem removido (`LAST_ORGANIZER`); organizador remove outro organizador diretamente; remoção preserva perfil e histórico, em tests/integration/membership/roles-removal.test.ts
- [ ] T073 [P] [US5] Testes de integração do convite direto: `find_account_for_invite` só para organizador, só correspondência exata por e-mail ou nome de usuário, devolve apenas nome e foto; já membro → `ALREADY_MEMBER`; aceitar aplica o papel definido e desfaz o bloqueio de removido, em tests/integration/membership/direct-invites.test.ts
- [ ] T074 [P] [US5] Testes de integração de edição de participação: só organizador altera posição e notas; notas fora da escala são recusadas; cada alteração gera linha em `rating_changes` com `changed_by` e `reason = manual`; organizador não consegue alterar `profiles` de outro, em tests/integration/membership/participation.test.ts

### Implementation for User Story 5

- [ ] T075 [P] [US5] Implementar regras de permissão em src/domain/group/permissions.ts
- [ ] T076 [US5] RPCs `set_member_role`, `remove_member` e `update_participation` em supabase/migrations/0015_rpc_membership.sql
- [ ] T077 [US5] RPCs `find_account_for_invite`, `send_direct_invite` e `respond_direct_invite` em supabase/migrations/0016_rpc_direct_invites.sql
- [ ] T078 [US5] Completar `MembershipPort` (setRole, removeMember, updateParticipation) em src/data/supabase/memberships.ts
- [ ] T079 [US5] Completar `InvitePort` (findAccountForInvite, sendDirectInvite, listMyPendingDirectInvites, respondDirectInvite) em src/data/supabase/invites.ts
- [ ] T080 [P] [US5] Página de detalhe do membro (papel, posição, notas por atributo; edição só para organizador; dados de conta só leitura) em src/app/routes/member-detail.tsx
- [ ] T081 [US5] Convite direto na página de convites (busca exata, escolha de papel, "não encontrado — envie o link") em src/app/routes/group-invites.tsx
- [ ] T082 [P] [US5] Lista de convites diretos pendentes com aceitar/recusar, exibindo apenas o nome do grupo (constituição, princípio V), em src/app/components/PendingInvites.tsx

---

## Phase 8: User Story 6 - Sair de um grupo (Priority: P2)

**Goal**: membro sai do grupo; único organizador é impedido; quem saiu pode voltar por link.

**Independent Test**: sair como jogador; tentar sair como único organizador; voltar por link.

### Tests for User Story 6 ⚠️

- [ ] T083 [P] [US6] Testes de integração de `leave_group`: membro sai → `inactive(left)` e deixa de ler o grupo; único organizador → `LAST_ORGANIZER`; volta por link válido com perfil restaurado, em tests/integration/membership/leave-group.test.ts

### Implementation for User Story 6

- [ ] T084 [US6] RPC `leave_group(group_id)` em supabase/migrations/0017_rpc_leave_group.sql
- [ ] T085 [US6] Implementar `MembershipPort.leaveGroup` em src/data/supabase/memberships.ts
- [ ] T086 [US6] Ação "Sair do grupo" com confirmação e mensagem de último organizador em src/app/routes/group-home.tsx

---

## Phase 9: User Story 7 - Editar meus dados de conta (Priority: P2)

**Goal**: usuário edita nome, e-mail, nome de usuário e foto (refletem em todos os grupos) e pode excluir a própria conta.

**Independent Test**: alterar nome e foto e ver em dois grupos; excluir conta e ver "usuário removido" no histórico; único organizador bloqueado.

### Tests for User Story 7 ⚠️

- [ ] T087 [P] [US7] Testes de integração de edição de conta: só o próprio altera `profiles`; conflitos `EMAIL_TAKEN`/`USERNAME_TAKEN`; troca de e-mail sincronizada com o Auth; upload de foto só no próprio caminho do Storage, em tests/integration/account/update-profile.test.ts
- [ ] T088 [P] [US7] Testes de integração de `delete-account`: único organizador → `SOLE_ORGANIZER` com a lista de grupos; caso contrário `name`, `email`, `username`, `avatar_path` = nulo, `deleted_at` preenchido, participações `inactive(account_deleted)`, usuário removido do Auth; novo cadastro com o mesmo e-mail é conta nova, em tests/integration/account/delete-account.test.ts

### Implementation for User Story 7

- [ ] T089 [US7] Bucket de fotos de perfil com políticas (cada usuário escreve só na própria pasta; membros de grupos em comum leem) em supabase/migrations/0018_storage_avatars.sql
- [ ] T090 [US7] Edge Function `delete-account` (research R9) em supabase/functions/delete-account/index.ts
- [ ] T091 [US7] Implementar `AccountPort` (getMyProfile, updateMyProfile, uploadMyAvatar, deleteMyAccount) em src/data/supabase/account.ts (da T024: `Profile.email` vem da sessão do Auth, porque a coluna `profiles.email` não é exposta pela API; trocar o e-mail é pelo Auth, e o gatilho da T022 sincroniza)
- [ ] T092 [US7] Página "Minha conta" (editar dados, foto, excluir conta com confirmação e lista de grupos bloqueantes) em src/app/routes/account.tsx
- [ ] T093 [P] [US7] Exibir "usuário removido" para perfis com `deleted_at` em src/app/components/MemberName.tsx

---

## Phase 10: User Story 8 - Participar de vários grupos (Priority: P2)

**Goal**: uma conta, vários grupos, alternância a qualquer momento, notas isoladas por grupo e modalidade.

**Independent Test**: conta em dois grupos; alternar; notas de um não aparecem no outro.

### Tests for User Story 8 ⚠️

- [ ] T094 [P] [US8] Testes de integração de isolamento: membro de dois grupos lê as notas de cada um apenas dentro do respectivo grupo; organizador de um grupo não altera nada no outro, em tests/integration/groups/multi-group-isolation.test.ts

### Implementation for User Story 8

- [ ] T095 [P] [US8] Página "Meus grupos" (lista, entrar em um grupo, convites diretos pendentes) em src/app/routes/groups.tsx
- [ ] T096 [US8] Seletor de grupo sempre acessível no cabeçalho em src/app/components/GroupSwitcher.tsx

---

## Phase 11: User Story 9 - Configurar a modalidade do grupo (Priority: P2)

**Goal**: organizador ajusta local/horário, atributos, pesos, escala e parâmetros de partida; efeitos nas notas conforme FR-027 a FR-030.

**Independent Test**: num grupo com avaliações, adicionar e excluir atributo e trocar a escala; conferir notas, sinalização e auditoria; outro grupo não muda.

### Tests for User Story 9 ⚠️

- [ ] T097 [P] [US9] Testes de unidade do planejador de mudança de configuração: atributo novo → nota padrão para todos (ativos e inativos) e `is_unrated = true`; atributo excluído → notas removidas; troca de escala → todas as notas convertidas por `convertRating`; outras mudanças → notas intactas; atributo excluído e recriado com o mesmo nome → tratado como atributo novo (nota padrão para todos e `is_unrated = true`), em tests/unit/domain/modality/config-change.test.ts
- [ ] T098 [P] [US9] Testes de propriedade do planejador: para qualquer configuração e conjunto de notas, todas as notas resultantes são inteiras e dentro da nova escala, e todo atributo restante tem exatamente uma nota por perfil, em tests/property/modality/config-change.property.test.ts
- [ ] T099 [P] [US9] Testes de integração de `apply_modality_config_change`: jogador → `FORBIDDEN`; exclusão de atributo em cascata; auditoria com `reason` `attribute_added` e `scale_changed`; perfis inativos também atualizados; nota fora da escala recusada; outro grupo inalterado; tentativa de alterar o nome da modalidade é recusada (FR-026), em tests/integration/modality/config-change.test.ts

### Implementation for User Story 9

- [ ] T100 [US9] Implementar o planejador `planConfigChange(current, next, ratings)` que produz o `ConfigChange` do contrato em src/domain/modality/config-change.ts
- [ ] T101 [US9] RPC `apply_modality_config_change(group_modality_id, change)` transacional (valida permissão, esquema e limites; define o `reason` da auditoria) em supabase/migrations/0019_rpc_config_change.sql
- [ ] T102 [US9] Implementar `ModalityConfigPort` em src/data/supabase/modality-config.ts
- [ ] T103 [US9] Página de configuração da modalidade (visualização para todos; edição só para organizador; aviso antes de excluir atributo ou mudar a escala mostrando o efeito nas notas) em src/app/routes/group-modality.tsx

---

## Phase 12: User Story 10 - Excluir uma modalidade do grupo (Priority: P2)

**Goal**: pedido de exclusão com confirmação de todos os organizadores; no MVP, bloqueio da única modalidade.

**Independent Test**: tentar excluir futsal (única modalidade) → bloqueado com sugestão de excluir o grupo.

### Tests for User Story 10 ⚠️

- [ ] T104 [P] [US10] Testes de unidade de `evaluateDeletionRequest`: conclui só quando todos os organizadores ativos atuais confirmaram; qualquer recusa cancela; organizador promovido depois passa a ser exigido; rebaixado/removido deixa de contar; solicitante conta como confirmado, em tests/unit/domain/deletion/evaluate.test.ts
- [ ] T105 [P] [US10] Testes de propriedade de `evaluateDeletionRequest` (para qualquer conjunto de organizadores e respostas, `completed` implica confirmação de todos os atuais e nenhuma recusa), em tests/property/deletion/evaluate.property.test.ts
- [ ] T106 [P] [US10] Testes de integração: pedido de exclusão da única modalidade → `ONLY_MODALITY`; jogador → `FORBIDDEN`; segundo pedido pendente para o mesmo alvo → `DELETION_PENDING`, em tests/integration/deletion/modality-deletion.test.ts

### Implementation for User Story 10

- [ ] T107 [US10] Implementar `evaluateDeletionRequest` em src/domain/deletion/evaluate.ts
- [ ] T108 [US10] RPCs `request_deletion`, `respond_deletion_request` e `cancel_deletion_request` (genéricas para os alvos `group` e `group_modality`; bloqueio da única modalidade) em supabase/migrations/0020_rpc_deletion.sql
- [ ] T109 [US10] Implementar `DeletionPort` em src/data/supabase/deletion.ts
- [ ] T110 [US10] Página de exclusões (pedidos pendentes, confirmar/recusar/cancelar; exclusão de modalidade bloqueada com sugestão) e aviso de pedido pendente para organizadores, em src/app/routes/group-deletions.tsx e src/app/components/PendingDeletionBanner.tsx

---

## Phase 13: User Story 11 - Excluir um grupo (Priority: P2)

**Goal**: exclusão definitiva do grupo após confirmação de todos os organizadores; contas preservadas.

**Independent Test**: com dois organizadores, recusar (nada muda), pedir de novo e confirmar (grupo some, contas ficam, links inválidos).

**Depende de**: Phase 12 (infraestrutura de pedido de exclusão).

### Tests for User Story 11 ⚠️

- [ ] T111 [P] [US11] Testes de integração da exclusão de grupo: único organizador conclui sozinho; recusa cancela; confirmação de todos exclui em cascata grupo, membros, notas, convites e links; contas (`profiles`) continuam; link antigo → `INVITE_INVALID`; solicitante pode cancelar, em tests/integration/deletion/group-deletion.test.ts

### Implementation for User Story 11

- [ ] T112 [US11] Exclusão em cascata do grupo ao concluir o pedido, dentro de `respond_deletion_request`, em supabase/migrations/0021_group_deletion_cascade.sql
- [ ] T113 [US11] Ação "Excluir grupo" (inicia o pedido; explica que todos os organizadores precisam confirmar) em src/app/routes/group-deletions.tsx

---

## Phase 14: Polish & Cross-Cutting Concerns

- [ ] T114 [P] Workflow agendado de manutenção do Supabase gratuito ativo: a cada 3 dias, executar uma **consulta real no banco** (ex.: `select` em uma tabela pequena via API REST com a chave pública) — um "ping" HTTP não conta como atividade (spike-notes, item a); segredos no GitHub; em .github/workflows/supabase-keepalive.yml
- [ ] T115 [P] Workflow de CI com lint, testes de unidade/propriedade e build em cada push em .github/workflows/ci.yml
- [ ] T116 [P] Roteamento SPA no Cloudflare Pages (redirecionar todas as rotas para index.html) em public/_redirects
- [ ] T117 [P] Revisão de acessibilidade e uso em tela de celular (rótulos, foco, contraste com as cores da marca, alvos de toque) nas páginas de src/app/routes/
- [ ] T118 Revisão de segurança: conferir que toda tabela tem RLS ativa, que funções SECURITY DEFINER têm `search_path` fixo e que nenhum e-mail de terceiro sai do banco; registrar em specs/001-groups-members/security-review.md
- [ ] T119 [P] Documentar configuração de produção e comandos do dia a dia no README.md, incluindo a ordem obrigatória do e-mail (configurar SMTP do Brevo → editar modelos pt-BR → testar entrega no Gmail e no Outlook), a habilitação do repasse de IP (`Sb-Forwarded-For`) no projeto Supabase, Cloudflare Pages, `supabase db push` e o workflow de manutenção (spike-notes, itens b e c)
- [ ] T120 Executar todos os cenários de specs/001-groups-members/quickstart.md e registrar o resultado, incluindo o teste de entrega real do e-mail de recuperação para contas Gmail e Outlook (conferir caixa de entrada vs. spam e o cabeçalho `Authentication-Results`; se rejeitado, acionar BL-004 — spike-notes, item c)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências; T001 (spike) primeiro, pois pode mudar decisões.
- **Foundational (Phase 2)**: depende do Setup; BLOQUEIA todas as histórias.
- **User Stories (Phases 3–13)**: dependem da Foundational.
- **Polish (Phase 14)**: depois das histórias desejadas.

### User Story Dependencies

| História | Depende de | Observação |
|---|---|---|
| US1 Conta | Foundational | Base para todas as outras |
| US2 Criar grupo | US1 (precisa estar logado) | |
| US3 Convite por link | US1, US2 | |
| US4 Ver membros | US2 | Testável com dados de semente, sem US3 |
| US5 Gerenciar membros | US4 | |
| US6 Sair | US2 | Reentrada por link usa US3 |
| US7 Minha conta | US1 | Exclusão de conta usa memberships (US2) |
| US8 Vários grupos | US2 | |
| US9 Configurar modalidade | US2 | Usa T029–T033 |
| US10 Excluir modalidade | US2 | Cria a infraestrutura de exclusão |
| US11 Excluir grupo | US10 | Reaproveita pedidos de exclusão |

### Within Each User Story

- Testes primeiro e falhando → domínio → RPC/migração → adaptador → hooks → páginas.
- Commit ao final de cada tarefa ou grupo lógico.

### Parallel Opportunities

- Setup: T003–T006, T008–T010 em paralelo após T002.
- Foundational: T011, T012 em paralelo; T029, T030, T032 em paralelo; T035, T036 em paralelo.
- Em cada história, as tarefas de teste marcadas [P] podem ser escritas juntas.
- Depois de US2, as histórias US4, US6, US7, US8, US9 e US10 podem avançar em paralelo.

---

## Parallel Example: User Story 3

```bash
# Escrever os testes juntos (todos devem falhar no começo):
Task: "T057 Testes de unidade das transições de estado em tests/unit/domain/membership/transitions.test.ts"
Task: "T058 Testes de integração dos links em tests/integration/invites/invite-links.test.ts"
Task: "T059 Teste E2E do convite em tests/e2e/invite-link.spec.ts"

# Depois, em paralelo:
Task: "T060 Transições de estado em src/domain/membership/transitions.ts"
Task: "T065 Página de gestão de links em src/app/routes/group-invites.tsx"
```

---

## Implementation Strategy

### MVP First (histórias P1)

1. Phase 1 (começando pelo spike T001) e Phase 2.
2. US1 → validar sozinha (cenários 1–3 do quickstart).
3. US2 → US3 → US4: fluxo completo "criar grupo, convidar, entrar, ver membros".
4. **PARAR E VALIDAR** com o grupo principal; publicar.

### Incremental Delivery

5. US5 e US6 (gestão do grupo) → US7 e US8 (conta e vários grupos) → US9 (configuração) → US10 e US11 (exclusões).
6. Cada história validada pelos seus testes e pelo quickstart antes da próxima.

---

## Notes

- **Implementação travada**: o `/speckit-implement` e qualquer escrita em `src/` ou `tests/` exigem confirmação explícita do desenvolvedor (CLAUDE.md e `.claude/settings.json`).
- Testes de integração exigem Docker Desktop com o Supabase local rodando (`npx supabase start`).
- Requisitos mínimos de senha ficam no backlog (BL-007); no MVP vale o mínimo do provedor de autenticação.
- Backlog relacionado: BL-001 a BL-003 e BL-007 (spec) e BL-004 a BL-006 (research R15) — nenhuma tarefa aqui implementa esses itens.
