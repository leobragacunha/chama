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

- [X] T029 [P] Testes de unidade (escrever antes, devem falhar) de `defaultRating` e `convertRating` com os exemplos da spec: 60% de 0–100 = 60; 60% de 0–5 = 3; 60/100 → 3/5; 70/100 → 4/5; empate arredonda para cima; resultado sempre inteiro e limitado a `[min, max]`, em tests/unit/domain/modality/scale.test.ts — *Nota: inclui o caso de ponto flutuante 57% de 0–50 = 29 (em JS, `57/100*50` = 28,4999…); a T031 deve calcular multiplicando antes de dividir (`pct*max/100`, `value*to.max/from.max`), como a função SQL `default_rating`.*
- [X] T030 [P] Testes de propriedade (fast-check) para escalas e notas aleatórias: resultado sempre inteiro dentro da escala de destino; converter para a mesma escala não muda a nota; nota padrão sempre dentro da faixa, em tests/property/modality/scale.property.test.ts — *Nota: 5 testes ("inteiro" e "dentro da escala" separados, um motivo de falha cada). Os geradores supõem escalas com `min ≥ 0` (logo `max ≥ 1`); decidido em 2026-12-03 tornar `scale_min ≥ 0` regra (T032, T033 e migração 0013).*
- [X] T031 Implementar `defaultRating(pct, scale)` e `convertRating(value, from, to)` = `clamp(roundHalfUp(value / from.max × to.max), to.min, to.max)` (research R11) em src/domain/modality/scale.ts
- [X] T032 [P] Testes de unidade do esquema de configuração (rejeita `scale_min >= scale_max`, `scale_min` negativo, peso ≤ 0, chave de atributo repetida, `default_rating_pct` fora de 0–100; aceita a configuração de supabase/catalog/futsal.json) em tests/unit/domain/modality/config-schema.test.ts — *Nota: contrato fixado pelos testes para a T033: `validateModalityConfig(input: unknown)` → `{ success: true, data }` ou `{ success: false, issues: ValidationIssue[] }`, com motivos do domínio (`not_above_min`, `negative`, `not_positive`, `duplicate`, `out_of_range`) e campos no formato `scale.max`, `attributes.1.key`. Também aceita uma modalidade fictícia (não futsal) para garantir o esquema genérico. O Zod hoje só existe como dependência indireta: a T033 deve instalá-lo como dependência direta (`npm install zod`).*
- [X] T033 Implementar o esquema Zod genérico de configuração de modalidade (sem nenhum valor de futsal fixo no código) em src/domain/modality/config-schema.ts; e criar a migração supabase/migrations/0013_scale_min_nonnegative.sql com a restrição `group_modalities_scale_min_nonnegative check (scale_min >= 0)` (mesma regra no banco, defesa final), verificada com um caso que aceita 0 e um que recusa −1 conferindo o nome da restrição — *Nota: Zod 4.6.7 instalado como dependência direta. O esquema também espelha as regras do banco da 0003 (escala inteira, formato da chave `^[a-z0-9_]{1,40}$`, rótulo 1–60 sem contar espaços, posição não vazia, `settings` objeto), com 7 testes a mais em config-schema.test.ts (18 no total). Motivos fora do vocabulário (ex.: campo faltando) usam o código do Zod (`invalid_type`).*

### Infraestrutura de testes e da aplicação

- [X] T034 Criar utilitários de teste de integração: criar usuários de teste, obter clientes autenticados por usuário, cliente de serviço para preparar dados e limpeza entre testes, em tests/integration/helpers/supabase.ts — *Nota: chave secreta em `SUPABASE_SECRET_KEY` (sem VITE_, só em .env.local; modelo em .env.example), carregada só no projeto de integração do Vitest; os utilitários recusam URL que não seja local. Contas de teste = e-mail `it-<aleatório>@exemplo.com`; `cleanupTestData()` apaga grupos → perfis → contas do Auth, inclusive sobras de execuções interrompidas. Os próprios utilitários têm 12 testes (tests/integration/helpers/supabase.test.ts). Tipos do banco gerados em src/data/supabase/database.types.ts (`npm run db:types` — RODAR APÓS CADA MIGRAÇÃO), usados pelo cliente do app e pelos de teste; arquivo fora do ESLint por ser gerado; build comprovou que os tipos não vão para o navegador.*
- [X] T035 [P] Testes de integração da base: catálogo contém futsal disponível e sua configuração passa no esquema do domínio (T033); o `default_config` gravado no banco é IGUAL ao conteúdo de supabase/catalog/futsal.json (a migração 0012 é uma cópia do arquivo — T027); a função SQL `default_rating()` devolve o mesmo valor que `defaultRating` do domínio para uma amostra de percentuais e escalas (0–100, 0–5, 1–5, 1–10), em tests/integration/catalog/base.test.ts — *Nota: 43 casos (3 do catálogo + 40 comparações SQL × domínio, uma por combinação; amostra inclui a escala 0–50 e 57%, a armadilha do ponto flutuante — o banco devolveu 29, confirmando a T029). Controle negativo feito: com `defaultRatingPct` alterado para 61 no banco, só o teste de igualdade com futsal.json falhou; valor restaurado e conferido.*
- [X] T036 [P] Criar o módulo de textos pt-BR (incluindo a mensagem de cada código de `DomainError`) em src/app/strings/pt-BR.ts — *Nota: `errorMessages` é `Record<DomainErrorCode, string>` (código sem mensagem não compila); `errorMessage(erro)` cita os grupos no SOLE_ORGANIZER e devolve `UNEXPECTED_ERROR_MESSAGE` para qualquer erro sem código (nunca mostra o texto técnico). 17 testes em tests/unit/app/strings/pt-BR.test.ts. Os textos das páginas entram aqui nas tarefas de cada história; mensagens por campo (`ValidationIssue.reason`) entram com os formulários (T039 em diante).*
- [X] T037 Montar o shell da aplicação: provedores (TanStack Query, sessão), roteador com as rotas de contracts/routes-and-functions.md como páginas vazias, e componente de rota protegida que redireciona para `/entrar` preservando o destino, em src/app/routes/index.tsx e src/app/components/RequireSession.tsx — *Nota: estado da sessão em src/app/session/context.ts (`loading` | `signed_out` | `signed_in`); src/app/App.tsx usa PROVISORIAMENTE `signed_out` fixo — a T038 troca pelo hook. Destino em `?redirect=`; `safeRedirectTarget` (src/app/routes/redirect.ts) só aceita caminhos internos (proteção contra redirecionamento aberto) e DEVE ser usada pela página /entrar ao voltar ao destino (T047; também o cadastro, T046, se mandar de volta ao convite). Testes: 10 de unidade (tests/unit/app/routes/redirect.test.ts) e 4 E2E × 2 navegadores (tests/e2e/app-shell.spec.ts). Sem testes de componente React (não previstos no plano; exigiriam Testing Library + jsdom).*
- [X] T038 Criar o hook de sessão sobre `AuthPort.onSessionChange` em src/app/hooks/useSession.ts — *Nota: a lógica está numa loja sem React (src/app/session/store.ts): começa em `loading`; conecta à AuthPort só com o primeiro inscrito (ouve `onSessionChange` e pergunta `currentSession()`); evento recebido antes da resposta inicial vence a resposta atrasada; falha em `currentSession()` vira `signed_out`; desconecta quando sai o último inscrito e ignora respostas tardias. O hook só liga a loja ao React com `useSyncExternalStore`. 14 testes de unidade com AuthPort falsa (tests/unit/app/session/store.test.ts; controle negativo: sem as proteções, falham exatamente os testes da corrida e da resposta tardia). NÃO ligado ao App.tsx ainda: a AuthPort é marcador até a T044 (ver nota lá).*

**Checkpoint**: banco, segurança base, domínio de escala/configuração e shell prontos — as histórias podem começar.

---

## Phase 3: User Story 1 - Criar conta e acessar o app (Priority: P1) 🎯 MVP

**Goal**: cadastro com nome, e-mail e senha (nome de usuário e foto opcionais), login por e-mail ou nome de usuário, recuperação de senha por e-mail.

**Independent Test**: criar conta, sair, entrar com e-mail e com nome de usuário, errar a senha (mensagem genérica) e recuperar a senha pelo e-mail capturado no servidor local.

### Tests for User Story 1 ⚠️ (escrever primeiro, devem falhar)

- [X] T039 [P] [US1] Testes de unidade de validação de cadastro: `name` obrigatório 1–80; `email` obrigatório e válido; `username` opcional 3–30 caracteres `[a-z0-9_.]` sem "@"; senha obrigatória (sem regra própria de tamanho ou complexidade no MVP — vale o mínimo do provedor; ver BL-007), em tests/unit/domain/account/validation.test.ts — *Nota: 28 testes. Contrato fixado para a T042: `validateSignUp({ name, email, password, username? })` → `{ success: true, data }` (dados normalizados, prontos para `AuthPort.signUp`) ou `{ success: false, issues }`, com motivos `required`, `too_short`, `too_long`, `invalid_format` e um problema por campo (todos os campos de uma vez). Normalização igual à do gatilho de cadastro (0007): nome e e-mail aparados; nome de usuário aparado e em minúsculas, vazio = ausente; senha intocada. Tamanho do nome contado como o `char_length` do Postgres (pontos de código, não `.length`: 80 emojis cabem). Vermelho conferido: a suíte falha por o módulo não existir; os erros `no-unsafe-*` do ESLint e o erro do tsc nesse arquivo somem quando a T042 criar o módulo.*
- [X] T040 [P] [US1] Testes de integração: cadastro cria `profiles`; e-mail e nome de usuário únicos sem diferenciar maiúsculas (`EMAIL_TAKEN`, `USERNAME_TAKEN`); login pela função `login` com nome de usuário e com e-mail; credencial errada devolve `INVALID_CREDENTIALS` idêntico para usuário inexistente e senha errada, em tests/integration/auth/signup-login.test.ts — *Nota: 13 testes. Passam pelo ADAPTADOR (quem produz os códigos do domínio): contrato `createSupabaseAuth(client): AuthPort` em src/data/supabase/auth.ts (T044). O "idêntico" do FR-004 é conferido direto na função `login` (status + corpo em texto), com guarda contra falso verde: a resposta precisa conter `INVALID_CREDENTIALS` (dois 404 de "função inexistente" seriam iguais). Contas não alteradas pelos testes são criadas uma vez por grupo (`beforeAll`), por causa do limite local de 30 cadastros/logins a cada 5 min por IP (config.jsonc) — se a suíte crescer e esbarrar nele, avaliar subir o limite só no ambiente local. Novo utilitário `uniqueTestIdentity()` em tests/integration/helpers/supabase.ts (e-mail/nome de usuário no padrão que a limpeza reconhece; `createTestUser` passou a usá-lo; 12 testes dos utilitários seguem verdes). Vermelho conferido: a suíte falha por o adaptador não existir.*
- [X] T041 [P] [US1] Teste E2E: cadastro → sair → entrar com nome de usuário → "esqueci a senha" → abrir e-mail no servidor local → redefinir → entrar com a nova senha, em tests/e2e/account-auth.spec.ts — *Nota: a jornada virou 6 cenários independentes (× 2 navegadores), cada um com preparação própria pela API: cadastro; sair; entrar com nome de usuário; entrar com e-mail; senha errada mostra `errorMessages.INVALID_CREDENTIALS`; recuperação pelo link do e-mail + login com a senha nova. O "sair" abre a sessão copiando-a para o `localStorage` (chave padrão do supabase-js `sb-127-auth-token`), sem passar pelo formulário de login; uma guarda confere essa preparação. Textos procurados nas páginas estão no cabeçalho do arquivo (contrato para T046–T048). O e-mail é lido pela API do Mailpit (porta 54324); conferido que no ambiente local não há limite de e-mails por hora (3 pedidos seguidos chegaram). Vermelho conferido: os 6 falham onde faltam campos/sessão.*

### Implementation for User Story 1

- [X] T042 [P] [US1] Implementar validação de cadastro e de nome de usuário em src/domain/account/validation.ts — *Nota: `validateSignUp(form)` com regras por campo em TypeScript puro e o formato do e-mail pelo `z.email()` do Zod. No nome de usuário, os caracteres são conferidos antes do tamanho ("jo@" → `invalid_format`). A regra do nome de usuário é uma função interna (`usernameProblem`), pronta para ser exportada quando a edição de perfil (US7) precisar dela. 28/28 testes da T039 verdes; controle negativo: com `.length` no lugar da contagem por pontos de código, falha só o teste dos 80 emojis.*
- [X] T043 [US1] Edge Function `login`: recebe `{ identifier, password }`; se não contiver "@", resolve o e-mail pelo `username` no servidor; autentica chamando o Auth com a chave secreta (só no servidor) e o cabeçalho `Sb-Forwarded-For` com o IP real do cliente, para o limite de tentativas valer por usuário e não pelo IP da função (spike-notes, item b); devolve a sessão; qualquer falha responde a mesma mensagem genérica (research R6) em supabase/functions/login/index.ts — *Nota (da T040): a falha deve seguir a convenção 3 de src/data/supabase/errors.ts (4xx + `{ "code": "INVALID_CREDENTIALS" }`) com status e corpo BYTE A BYTE iguais para usuário inexistente, e-mail inexistente e senha errada. O app chama a função sem sessão, só com a chave publicável (`sb_publishable_…`, que não é um JWT): conferir se a verificação de JWT da função precisa ser desligada para `login`.* — *Nota (T043, feita): `fetch` direto ao PostgREST e ao Auth, sem bibliotecas. Falha = 401 + `{"code":"INVALID_CREDENTIALS"}` (mesmos bytes sempre, inclusive corpo inválido e erro inesperado, que só é registrado no log). Nome de usuário inexistente ainda chama o Auth com `nao-existe@login.invalid`: mesma demora e mesma contagem no limite de tentativas que uma senha errada (sem isso, o tempo de resposta revelaria quais nomes existem). Verificação de JWT desligada em supabase/config.jsonc (`functions.login.verify_jwt = false`); em produção, publicar com `--no-verify-jwt` e habilitar o repasse de IP (`Sb-Forwarded-For`) — registrar no README (T119). ESLint: bloco próprio para supabase/functions (Deno, sem regras com tipos). O Supabase local só passou a servir funções após `supabase stop` + `supabase start`. Conferido por roteiro descartável contra o Supabase local: login por e-mail, nome de usuário e nome de usuário em maiúsculas → 200 com sessão; senha errada, usuário/e-mail inexistentes e corpo inválido → respostas idênticas byte a byte; CORS ok. Os testes da T040 rodam inteiros a partir da T044 (o arquivo importa o adaptador).*
- [X] T044 [US1] Implementar `AuthPort` (signUp — que chama a RPC `username_available` ANTES de criar a conta e lança `USERNAME_TAKEN` se o nome estiver em uso (T022) —, signIn via função `login`, signOut, requestPasswordReset sempre com sucesso aparente, completePasswordReset, currentSession, onSessionChange) em src/data/supabase/auth.ts — *Nota (da T038): ao implementar, trocar em src/app/App.tsx a constante provisória `signed_out` por `useSession(getDataPorts().auth)` (src/app/hooks/useSession.ts) dentro do componente App; `onSessionChange` deve avisar login, logout e renovação de sessão. (da T040): exportar a fábrica `createSupabaseAuth(client)` (o cliente vem de fora: o app passa `getSupabaseClient()`, os testes de integração um cliente sem sessão em disco) e usá-la em `createSupabasePorts()`. (da T041): manter a chave padrão de armazenamento da sessão do supabase-js (o E2E abre sessões por ela); `requestPasswordReset` deve mandar o link para `<origem do app>/redefinir-senha`.* — *Nota (T044, feita): a fábrica recebe uma FUNÇÃO que entrega o cliente — `createSupabaseAuth(getSupabaseClient)` — e não o cliente pronto: assim montar as portas não exige as variáveis do Supabase (o teste do registro roda sem .env.local); padrão para os próximos adaptadores. O teste do registro passou a usar `AccountPort.getMyProfile` como exemplo de marcador. `signUp` valida e normaliza com `validateSignUp` (VALIDATION_FAILED) antes de tudo; `signOut` usa `scope: 'local'` (sai só deste aparelho); `requestPasswordReset` engole recusas do Auth (sucesso aparente) mas repassa falha de rede. App.tsx agora usa `useSession(getDataPorts().auth)`. 13/13 testes da T040 verdes (68 de integração no total). Controles negativos: sem a pergunta `username_available`, falham só os 2 de USERNAME_TAKEN; com a função `login` vazando um campo para nome inexistente, falha só o teste de resposta idêntica (o teste pelo adaptador continua verde — por isso a comparação crua existe). ATENÇÃO: no Windows, o Supabase local NÃO recarrega a função ao salvar o arquivo; após editar supabase/functions, rodar `docker restart supabase_edge_runtime_chama`. E2E: shell 8/8; no "sair" (T041) a preparação com sessão já passa, falta o botão (T048).*
- [X] T045 [P] [US1] Modelo de e-mail de recuperação de senha em pt-BR em supabase/templates/recovery.html, referenciado em supabase/config.jsonc (vale no ambiente local; em produção, o modelo só pode ser editado depois de configurar o SMTP do Brevo — spike-notes, item c) — *Nota (da T041): o E2E pega o PRIMEIRO link (`href`) do e-mail; o modelo deve ter um único link, o de redefinição (`{{ .ConfirmationURL }}`).* — *Nota (da T045): assunto "Redefina sua senha do Chama"; botão "Criar nova senha"; estilos inline, layout em tabela e sem imagens (clientes de e-mail); cores da marca com texto escuro no botão. Mudar o caminho/assunto no config.jsonc exige `supabase stop` + `supabase start`; mudar só o HTML exige `docker restart supabase_auth_chama` (no Windows o Auth NÃO percebe a edição do arquivo e segue enviando a versão antiga — mesmo problema das Edge Functions). Cores copiadas de src/index.css (tema claro), listadas no comentário do modelo: mudou a paleta, atualize o e-mail. Sem teste permanente próprio: o E2E da T041 (recuperação) cobre o fluxo inteiro; verificado agora por script descartável no Mailpit (assunto, modelo, acentos, um único link, tipo recovery, redirect para /redefinir-senha). Em produção, colar este HTML no painel depois do SMTP do Brevo (T119).*
- [X] T046 [P] [US1] Página de cadastro (nome, e-mail, senha, nome de usuário opcional; erros por campo) em src/app/routes/signup.tsx — *Nota (da T041): rótulos "Nome", "E-mail", "Senha" (exatos) e "Nome de usuário…"; botão "Criar conta"; depois do cadastro, vai para /grupos.* — *Nota (T046, feita): React Hook Form (instalado agora, previsto no plano) com um resolver que usa `validateSignUp` do domínio (mesma regra no navegador e no adaptador). Erros do servidor viram mensagem no campo por `formFeedback` (src/app/forms/form-feedback.ts, reaproveitável na T047/T048; 9 testes de unidade): EMAIL_TAKEN → e-mail, USERNAME_TAKEN → nome de usuário, VALIDATION_FAILED → cada campo, o resto → mensagem geral (role="alert"). Mensagens por campo em `fieldErrorMessages` (pt-BR.ts). A página leva ao destino quando a SESSÃO vira `signed_in` (e não logo após o envio), respeitando `?redirect=` via `safeRedirectTarget` (convite da US3); quem já está logado e abre /cadastro também é levado. Novos: src/components/ui/{button,input,label}.tsx (estilo shadcn, escritos à mão, sem Radix por ora; botão 19px negrito pela regra de contraste), src/app/components/TextField.tsx (rótulo + dica + erro ligados por aria-describedby/aria-invalid), src/app/components/AuthLayout.tsx (logo importado de assets/logo/svg, versão clara/escura), src/app/hooks/useAuthActions.ts (`useSignUp` com useMutation), token `--primary-text` no index.css. E2E: 2 cenários novos em account-auth.spec.ts (e-mail já usado e nome de usuário inválido, conferidos pela descrição acessível do campo) + utilitário `signUpThroughForm`; 6/6 (× 2 navegadores) verdes. Controle negativo: sem o erro no aria-describedby, falham só os 2 cenários de erro por campo.*
- [X] T047 [P] [US1] Página de login (campo único "e-mail ou nome de usuário" + senha) em src/app/routes/login.tsx — *Nota (da T041): rótulos "E-mail ou nome de usuário" e "Senha"; botão "Entrar"; link "Esqueci a senha" para /recuperar-senha; erro de credencial mostra `errorMessages.INVALID_CREDENTIALS` e fica em /entrar.* — *Nota (T047, feita): `validateSignIn` no domínio (só campos preenchidos; identificador aparado, senha intocada; formato NÃO conferido, para não revelar nada — FR-004), 5 testes de unidade. INVALID_CREDENTIALS vira mensagem GERAL (role="alert"), nunca no campo. Leva ao destino quando a sessão vira `signed_in`, usando `safeRedirectTarget(?redirect=)`; link "Criar conta" leva o destino adiante por `pathKeepingRedirect` (novo em redirect.ts, 3 testes; o cadastro passou a usá-lo também). A ligação React Hook Form ↔ domínio saiu da página de cadastro para src/app/forms/react-hook-form.ts (`domainResolver`, `showFeedback`), usada pelas duas páginas. `useSignIn` em useAuthActions.ts. Mensagem de senha vazia passou a "Informe a senha." (serve a cadastro e login). E2E: novo cenário "vindo de uma página logada, volta para ela depois de entrar"; account-auth 7/9 cenários verdes × 2 navegadores (faltam "sair" e "recuperar", da T048 — conferido que param no botão Sair e no campo E-mail de /recuperar-senha). Controle negativo: com o login ignorando ?redirect=, falha só o cenário de volta ao destino.*
- [X] T048 [P] [US1] Páginas de recuperação e redefinição de senha em src/app/routes/forgot-password.tsx e src/app/routes/reset-password.tsx; e cabeçalho da área logada com o botão "Sair" (AuthPort.signOut) em src/app/components/AppHeader.tsx, no layout de `<RequireSession>` — *Nota (da T041): o "Sair" não tinha tarefa; decidido em 2026-12-06 que fica no cabeçalho da área logada (a T096, seletor de grupo, entra no mesmo cabeçalho). Rótulos: /recuperar-senha "E-mail" + botão "Enviar link"; /redefinir-senha "Nova senha" + botão "Salvar nova senha", e depois vai para /grupos.* — *Nota (T048, feita): `validatePasswordResetRequest` (e-mail, mesma regra do cadastro) e `validateNewPassword` (só preenchida, BL-007) no domínio, 5 testes de unidade. /recuperar-senha: depois de enviar mostra SEMPRE a mesma confirmação (role="status"), exista ou não a conta; só falha de rede vira erro. /redefinir-senha: decide pela sessão criada pelo link — carregando / sem sessão = aviso "link não é mais válido" + "Pedir um novo link" / com sessão = formulário; depois de salvar vai para /grupos (quem já está logado e abre a página também vê o formulário: aceitável no MVP). AppHeader (logo + "Sair") renderizado pelo RequireSession em todas as páginas logadas; após sair, a loja vira `signed_out` e o RequireSession leva a /entrar (sem navegação manual). Sem rede, "Sair" também funciona: com scope 'local', o supabase-js apaga a sessão do aparelho ANTES de avisar o servidor (GoTrueClient._signOut; só o aviso falha e o refresh token segue válido no servidor até expirar) — comportamento da BIBLIOTECA, igual em local e produção; protegido pelo E2E "sair sem conexão também sai deste aparelho" (o logout é derrubado com page.route), que avisa se uma atualização do supabase-js o mudar. Controle negativo (scope 'global' no adaptador): falha só esse cenário — e revelou uma CORRIDA no E2E "sair" da T041 (o goto('/grupos') podia chegar antes de a sessão ser apagada); corrigida esperando a chegada a /entrar antes do goto. Sem mensagem de erro no cabeçalho (ele some junto com a sessão). playwright.config.ts ganhou `PW_SLOWMO` (ms entre ações) para assistir a um teste em velocidade humana com --headed. Novo componente Logo (claro/escuro), usado pelo AuthLayout e pelo AppHeader. Hooks useSignOut, useRequestPasswordReset, useCompletePasswordReset. E2E: 2 cenários novos (e-mail sem conta recebe a confirmação de sempre; /redefinir-senha sem link válido mostra o aviso); account-auth 11/11 × 2 navegadores verdes, inclusive a jornada completa pelo e-mail do Mailpit; suíte E2E 30/30. Controle negativo: com o formulário aparecendo sem sessão, falha só o cenário de link inválido.*

**Checkpoint**: US1 funcional e testável sozinha.

---

## Phase 4: User Story 2 - Criar um grupo (Priority: P1)

**Goal**: usuário logado cria grupo com nome, descrição opcional e modalidade (só futsal), com a configuração padrão, e vira organizador.

**Independent Test**: criar grupo e verificar futsal com a configuração padrão (FR-025a) e o criador como organizador; tentar sem nome e sem modalidade.

### Tests for User Story 2 ⚠️

- [X] T049 [P] [US2] Testes de unidade de validação de grupo: `name` obrigatório 1–60; `description` até 280; modalidade obrigatória, em tests/unit/domain/group/validation.test.ts — *Nota: 17 testes. Contrato fixado para a T051: `validateCreateGroup({ name, description?, modalityId })` → `{ success: true, data }` (normalizado, pronto para `GroupPort.createGroup`) ou `{ success: false, issues }`, motivos `required` e `too_long`, um problema por campo (todos de uma vez), campos `name`, `description`, `modalityId`. Espelha 0003_groups.sql: nome contado DEPOIS de aparar (o banco usa `char_length(btrim(name))`) e em pontos de código (60 emojis cabem); descrição até 280 pontos de código. Normalização (decisão da T049, mesma linha do cadastro): nome e descrição aparados; descrição vazia ou só espaços = sem descrição (`undefined`); quebras de linha do meio mantidas. Modalidade: só recusa vazia; disponibilidade é do servidor (T050). Vermelho conferido: a suíte falha por o módulo não existir (o erro do tsc no arquivo some com a T051).*
- [X] T050 [P] [US2] Testes de integração de `create_group`: cria grupo, `group_modalities` copiado do `default_config`, 6 atributos, criador `organizer`/`active`, perfil de modalidade com notas padrão; recusa modalidade indisponível; listagem só mostra modalidades disponíveis, em tests/integration/groups/create-group.test.ts — *Nota: 19 testes, pelo ADAPTADOR (como na T040): contrato `createSupabaseGroups(() => client): GroupPort` em src/data/supabase/groups.ts (T053), cliente LOGADO (RLS valendo); o cliente de serviço só observa o que foi gravado. Esperado lido do catálogo (`modalities.default_config`, validado por `validateModalityConfig`) — nada de futsal fixo; que o padrão é o de futsal.json garante a T035. Gravado: nome/descrição; `created_by`; exatamente 1 modalidade do grupo (a escolhida); escala, nota padrão e `settings` iguais ao padrão; atributos iguais ao padrão (key, label, weight, position, sortOrder); criador `organizer`/`active` e único membro; 1 participação na modalidade do grupo com `is_unrated = true`; posição da participação é uma das posições dos atributos da configuração; uma nota por atributo; todas = `defaultRating(pct, escala)`; notas padrão com `updated_by` nulo (dadas pelo sistema); auditoria (`rating_changes`) com motivo `member_joined` e `changed_by` = criador; retorno `GroupDetail` com `myRole: 'organizer'` e a modalidade. Recusa (DECISÃO da T050, contrato para a T052): modalidade indisponível OU inexistente → `chama:VALIDATION_FAILED` com issues `[{ field: 'modalityId', reason: 'unavailable' }]` (erro no campo da modalidade; não revela se uma modalidade escondida existe); a recusa não deixa grupo gravado (transação). Listagem: inclui futsal, exclui indisponível (o RLS `modalities_select_available` já esconde; o teste protege o adaptador). Utilitários novos: `createTestModality({ isAvailable })` (copia o `default_config` do futsal, chave `it_<aleatório>`) e `cleanupTestData` passou a apagar modalidades `it\_%` depois dos grupos (o "_" escapado no LIKE); 3 testes novos dos utilitários, 15/15 verdes. Vermelho conferido: a suíte falha por o adaptador não existir; os erros `no-unsafe-*` do ESLint e do tsc no arquivo somem com a T053. Decisão do desenvolvedor (2026-12-12): novo motivo de auditoria `member_joined` para as notas padrão de quem entra no grupo (criador e, na US3, quem aceita convite) — criado em supabase/migrations/0014_rating_reason_member_joined.sql (aplicada no local, tipos regenerados; data-model e supabase/seed.sql atualizados: o seed usava `attribute_added`). ATENÇÃO T052: o arquivo previsto (0013_rpc_create_group.sql) colide com a 0013 existente e a 0014 já foi usada — usar 0015_rpc_create_group.sql; antes de gravar as notas, `perform set_config('chama.rating_change_reason', 'member_joined', true)`.*

### Implementation for User Story 2

- [X] T051 [P] [US2] Implementar validação de grupo em src/domain/group/validation.ts
- [X] T052 [US2] RPC `create_group(name, description, modality_id)` transacional (grupo + modalidade do grupo + atributos + membro organizador + perfil de modalidade com nota padrão calculada por `default_rating()`), em supabase/migrations/0015_rpc_create_group.sql — *Nota: arquivo 0015 (0013 e 0014 já usadas). Assinatura `create_group(p_name, p_modality_id, p_description default null)`: descrição opcional e por último (o Postgres exige parâmetros com padrão no fim; a API chama pelos nomes); devolve o `uuid` do grupo — o adaptador (T053) lê o `GroupDetail` depois. Só `authenticated` executa (anon recusado: "permission denied"). Valida como o formulário (T051), todos os campos de uma vez, em `chama:VALIDATION_FAILED`: `name` required/too_long, `description` too_long, `modalityId` required/unavailable (indisponível ou inexistente); sem perfil ativo → `chama:FORBIDDEN`. Normaliza igual ao formulário (apara; descrição vazia = nula). Posição avaliada do criador = a do primeiro atributo por `sort_order` (MVP: uma posição por modalidade). Notas padrão com `set_config('chama.rating_change_reason', 'member_joined', true)` e motivo zerado depois. Conferido em transações desfeitas (como a Ana do seed): 6 atributos, organizador/ativo, perfil "não avaliado", 6 notas = 60, `updated_by` nulo, auditoria `member_joined` × 6 com o criador; recusas com os `issues` esperados. Os 19 testes da T050 só rodam com o adaptador (T053). ATENÇÃO numeração: os nomes de migração previstos nas tarefas seguintes (T061 0014, T076 0015, T077 0016, T084 0017, T101 0019, T108 0020) colidem — a próxima livre é 0016; usar sempre o próximo número livre ao executar cada uma.*
- [X] T053 [US2] Implementar `GroupPort` (listAvailableModalities, createGroup, listMyGroups, getGroup, updateGroup) em src/data/supabase/groups.ts — *Nota: feitos `listAvailableModalities` e `createGroup` (os 19 testes da T050 verdes); `listMyGroups`, `getGroup` e `updateGroup` passaram para a T121 por não terem testes (decisão do desenvolvedor, 2026-12-13) e, até lá, lançam erro de desenvolvimento "ainda não implementado (T121)". `createGroup` valida com `validateCreateGroup` (T051), chama a RPC `create_group` e devolve o `GroupDetail` lido por `readGroupDetail` (interno; base para o `getGroup` da T121): o próprio vínculo ativo + grupo + modalidades; sem vínculo → `NOT_A_MEMBER`. Lacuna encontrada: `myRole` exige o id do próprio perfil, mas a API não expõe `profiles.auth_user_id` (T024) — decisão do desenvolvedor: RPC mínima `my_profile_id()` em supabase/migrations/0016_rpc_my_profile_id.sql (só `authenticated`; devolve só o próprio id; reaproveitável na T091). Porta ligada em src/data/supabase/index.ts. Próxima migração livre: 0017.*
- [X] T121 [US2] Testes de integração (antes do código, vistos falhando) e implementação de `listMyGroups`, `getGroup` e `updateGroup` do `GroupPort` em tests/integration/groups/group-port.test.ts e src/data/supabase/groups.ts: meus grupos com o meu papel, sem grupos de que não participo nem dos que saí; `getGroup` de não membro (e de membro inativo) → `NOT_A_MEMBER`; organizador edita nome/descrição (aparados; descrição vazia = nula); jogador editando → `FORBIDDEN` (o RLS `groups_update_organizers` só filtra linhas, sem erro: o adaptador precisa distinguir); validação do `patch` (nome 1–60, descrição até 280) → `VALIDATION_FAILED`. Reaproveitar `readGroupDetail` (T053). Necessária antes da T054/T056 — *Nota: 19 testes de integração em group-port.test.ts (4 contas criadas uma vez; cada caso de edição cria o próprio grupo) + 10 de unidade para `validateUpdateGroup({ name?, description?: string | null })` em tests/unit/domain/group/validation.test.ts (só os campos enviados voltam nos dados; descrição vazia/só espaços/null → null; mesmas regras de tamanho da criação). Vermelho conferido (unidade: função inexistente; integração: "ainda não implementado"). `listMyGroups`: vínculos ativos do próprio perfil, ordenados por nome (pt-BR); conta excluída → `[]`. `getGroup` = `readGroupDetail`; grupo inexistente também → `NOT_A_MEMBER` (não revela se existe). `updateGroup`: valida → lê o próprio papel (não membro → `NOT_A_MEMBER`, jogador → `FORBIDDEN`) → pedido vazio devolve o grupo sem gravar → UPDATE direto (permitido pela T024 a organizadores) → zero linhas (perdeu o papel no meio) → `FORBIDDEN`. Verde: 311 testes (unidade + integração), tsc, ESLint e Prettier limpos.*
- [X] T054 [US2] Hooks de grupo sobre a porta em src/app/hooks/useGroups.ts — *Nota: `useAvailableModalities`, `useMyGroups`, `useGroup(groupId)` (useQuery) e `useCreateGroup`, `useUpdateGroup(groupId)` (useMutation; ao terminar, guardam o `GroupDetail` devolvido no cache do detalhe e marcam "meus grupos" para nova busca). Chaves do cache com o id da conta logada (`groupKeys`, `['groups', userId, ...]`): outra conta no mesmo aparelho nunca vê o cache da anterior; sem sessão, nada é buscado. Catálogo com `staleTime` de 1 h. Sem teste próprio (o projeto não tem biblioteca de teste de hooks/React; a lógica está na porta, coberta pela T050/T121): a cobertura vem de teste de tela.*
- [X] T055 [P] [US2] Página "Novo grupo" (nome, descrição, modalidade com futsal como única opção) em src/app/routes/group-new.tsx — *Nota: mesmo padrão do cadastro (validação no navegador com `validateCreateGroup` + erros do servidor no campo certo); modalidade vem do catálogo (`useAvailableModalities`), já escolhida quando há uma só; depois de criar, vai para `/grupos/<id>`; "Cancelar" volta a /grupos. Rótulos em `newGroupTexts` (contrato com o E2E da T122). Lacuna encontrada: a tabela de mensagens por campo era única (`name.too_long` = "80 caracteres", do nome da PESSOA) — agora cada formulário pode passar a própria tabela a `formFeedback`/`fieldErrorMessage`/`domainResolver` (padrão: a de conta); `groupFieldErrorMessages` criada; 2 testes de unidade novos em form-feedback.test.ts (vistos falhando antes). Novos campos acessíveis `TextAreaField` e (a pedido do desenvolvedor, no lugar do `<select>` nativo) `ComboboxField` — combobox do shadcn/ui (Popover + Command; dependências `@radix-ui/react-popover` e `cmdk`; src/components/ui/popover.tsx e command.tsx escritos à mão a partir do registro do shadcn, com alvo de toque de 44px e texto de 16px), controlado via `<Controller>`; gatilho com role="combobox" ligado ao rótulo "Modalidade"; conferido no navegador: já vem escolhida, busca, Enter escolhe e fecha, foco volta ao gatilho — em src/app/components/FormFields.tsx; a pedido do desenvolvedor, o `TextField` (T046) foi unificado no mesmo arquivo, sobre o mesmo `FieldShell` (acessibilidade num lugar só; 24 E2E de conta verdes depois); src/app/components/TextField.tsx removido. Conferido no navegador com script descartável (Ana do seed): sem nome → erro no campo e continua na página; preenchido → /grupos/<id> (grupo da conferência apagado depois).*
- [X] T056 [P] [US2] Página inicial do grupo em src/app/routes/group-home.tsx — *Nota: versão mínima da "visão do grupo" (contrato de rotas): nome, descrição (quebras de linha mantidas), meu papel e modalidade; atalhos para as seções (Membros e "Modalidade e avaliações" para todos; Convites e Pedidos de exclusão só para organizadores — as páginas ainda são provisórias, cada uma entra na sua história); "Voltar para Meus grupos". Não membro ou grupo inexistente → mensagem de NOT_A_MEMBER, sem dado do grupo (FR-023). Edição de nome/descrição NÃO entrou (nenhuma tarefa de tela pede; o hook `useUpdateGroup` existe). Caminhos das seções em `groupSectionPaths` (src/app/routes/paths.ts); textos em `groupHomeTexts`. Ajuste no App.tsx: o cache não repete buscas recusadas com DomainError (o padrão do TanStack Query repetiria 3 vezes, atrasando ~7 s a mensagem de NOT_A_MEMBER); falhas passageiras continuam repetindo até 3 vezes. Conferido no navegador com script descartável: Ana (organizadora) vê as 4 seções; Bia (jogadora) só 2; grupo inexistente → "Você não participa deste grupo." em ~0,4 s. 204 testes de unidade e 24 E2E de conta verdes.*
- [X] T123 [US2] Página "Meus grupos" mínima (substitui a provisória de /grupos): lista dos meus grupos com o meu papel (`useMyGroups`, T054), cada um levando a `/grupos/<id>`; estado vazio convidando a criar o primeiro grupo; botão "Novo grupo" levando a /grupos/novo; carregando e erro tratados, em src/app/routes/groups.tsx. Sem os convites diretos pendentes (ficam na T095, US8). Necessária antes da T122 (decisão do desenvolvedor, 2026-12-13: sem ela a US2 só era alcançável digitando /grupos/novo) — *Nota: "Novo grupo" é um LINK com aparência de botão (anunciado como link; abre em outra aba): para isso os estilos do botão saíram para src/components/ui/button-variants.ts (o ESLint `react-refresh/only-export-components` não deixa o arquivo do componente exportar funções). Caminhos das páginas de grupo em src/app/routes/paths.ts (`MY_GROUPS_PATH`, `NEW_GROUP_PATH`, `groupPath`), usados também pela T055. Textos em `myGroupsTexts` e `roleLabels` (Organizador/Jogador). Sem teste próprio (cobertura pelo E2E da T122); conferido no navegador com script descartável (Ana do seed): "Futsal da Firma — Organizador" e o link leva a /grupos/novo. 204 testes de unidade e 24 E2E de conta verdes depois da mudança no botão.*
- [X] T122 [US2] Teste E2E da criação de grupo (depois da T055, da T056 e da T123), em tests/e2e/create-group.spec.ts: logado, em "Meus grupos" clicar "Novo grupo" → preencher nome e descrição, escolher a modalidade → criar → cair na página inicial do grupo com o nome e a descrição; o grupo aparece em "meus grupos" com o papel de organizador; e, em caso separado, tentar criar sem nome → mensagem de erro no campo do nome e nenhum grupo criado. Cobre os hooks da T054 e as páginas da T055/T056/T123 (decisão do desenvolvedor, 2026-12-13). A modalidade é um combobox (`getByRole('combobox', { name: 'Modalidade' })`): conferir que já vem escolhida e, se escolher, abrir → clicar a opção (as animações de abrir/fechar exigem esperar a lista aparecer/sumir) — *Nota: 5 cenários independentes × 2 celulares = 10 testes: (1) de "Meus grupos" → "Novo grupo" → criar → página do grupo com nome e descrição; (2) as opções do combobox são as modalidades disponíveis lidas do catálogo (nada de futsal escrito); (3) sem nome → erro ligado ao campo (descrição acessível); (4) sem nome → nenhum grupo gravado para a conta (conta própria); (5) grupo criado na PREPARAÇÃO pelo adaptador aparece em "Meus grupos" como Organizador (não depende do cenário 1). `openSignedIn` extraído de account-auth.spec.ts para tests/e2e/helpers/session.ts (compartilhado). 34/34 E2E verdes (10 novos + 24 de conta). Como as páginas já existiam, os testes nasceram verdes (não houve "vermelho" antes do código).*

**Checkpoint**: US1 + US2 funcionam de forma independente.

---

## Phase 5: User Story 3 - Convidar amigos por link (Priority: P1)

**Goal**: organizador gera e revoga links; quem abre o link passa por cadastro/login e confirma a entrada como jogador.

**Independent Test**: gerar link e abrir com (a) pessoa sem conta, (b) com conta deslogada, (c) logada não membro, (d) membro; revogar e abrir de novo; removido e quem saiu tentando voltar.

### Tests for User Story 3 ⚠️

- [X] T057 [P] [US3] Testes de unidade das transições de estado do membro (entrar, sair → `inactive(left)`, remover → `inactive(removed)`, voltar por link só se não removido, conta excluída é definitiva) em tests/unit/domain/membership/transitions.test.ts — *Nota (2026-12-17): 18 testes, vistos falhando (o módulo da T060 ainda não existe). O contrato esperado da T060 está no cabeçalho do arquivo. Inclui a entrada por convite direto (US5), que faz parte do diagrama do data-model e não tinha outra tarefa de unidade. Conta excluída tentando entrar → `FORBIDDEN`, e as RPCs da T061 e da US5 devem usar os mesmos códigos*
- [X] T058 [P] [US3] Testes de integração dos links: só organizador cria/revoga; token com ≥ 128 bits; `accept_invite_link` com link revogado → `INVITE_INVALID`; removido → `MEMBER_REMOVED`; já membro → sem novo vínculo; quem saiu → reativa com notas preservadas; novo membro → `player` com nota padrão igual a `defaultRating` do domínio e `is_unrated = true`; `preview_invite` com token válido devolve **apenas o nome do grupo** (nenhum membro, nota ou configuração) e com token revogado não devolve nada, em tests/integration/invites/invite-links.test.ts — *Gabarito (decidido em 2026-12-17): o resultado esperado de cada entrada pelo link (situação final ou código de recusa) vem de `joinByLink` de src/domain/membership/transitions.ts, e não de valores escritos à mão: assim o SQL e o domínio não podem divergir sem um teste falhar* — *Nota (2026-12-17): 44 testes, vistos falhando (o adaptador da T062 ainda não existe). Os testes passam pelo `InvitePort` (`createSupabaseInvites`), exceto a privacidade do `preview_invite` e o aceite por visitante, testados direto na RPC. O contrato que a T061 precisa seguir está no cabeçalho do arquivo: `preview_invite(p_token)` devolve jsonb `{ group_name, viewer }`, mais `group_id` só para quem já é membro, e pode ser chamada por visitantes; gerar ou revogar link: jogador → `FORBIDDEN`, não membro → `NOT_A_MEMBER`. Também cobre o que a tarefa não listava: listagem só para organizadores, revogar um link não afeta os outros, link de grupo excluído, prévia para cada situação de quem abre o link e aceite negado a visitantes. Só 5 contas (limite de logins do Auth local); o isolamento vem de um grupo por bloco. Até a T061 rodar `npm run db:types`, o `tsc` acusa as RPCs novas, então a CI fica vermelha se houver push antes*
- [X] T059 [P] [US3] Teste E2E: organizador gera link; em contexto anônimo, abrir link → cadastro → volta para a confirmação → confirmar → ver o grupo; e, logado com outra conta, abrir o link → a confirmação mostra a conta atual → trocar de conta → confirmar com a conta certa, em tests/e2e/invite-link.spec.ts — *Nota (2026-12-17): 11 cenários independentes, vistos falhando no Android (mobile-chrome), porque as páginas ainda não existem. Além das jornadas da tarefa, cobre recusar, quem já é membro ir direto ao grupo, link inexistente e removido. Os textos procurados estão em `inviteTexts` e `inviteLinksTexts` de src/app/strings/pt-BR.ts, criados aqui como contrato com a T063 e a T065; a página de convite mostra a conta pelo e-mail ("Você vai entrar como …"). "Trocar de conta" deve levar a `/entrar?redirect=/convite/<token>` já sem sessão; a volta do LOGIN pelo `?redirect=` já funciona (T047), falta o CADASTRO (T064). Só 4 contas (limite de logins do Auth local); cada cenário cria o próprio grupo e link*

### Implementation for User Story 3

- [X] T060 [P] [US3] Implementar transições de estado do membro em src/domain/membership/transitions.ts — *Nota (2026-12-17): os 18 testes da T057 passam. O tipo `Role` passou a ser definido aqui e reexportado por src/data/ports.ts (mesmo padrão de `RatingScale`), porque o domínio não pode importar de src/data; quem importa `Role` de ports não muda. O app não chama estas funções (quem decide é o banco); elas servem de gabarito para os testes de integração T058, T072, T073, T083 e T088*
- [X] T061 [US3] RPCs `create_invite_link`, `revoke_invite_link`, `preview_invite(token)` e `accept_invite_link(token)` (bloqueio de removidos, reativação, criação de perfil de modalidade e notas padrão via `default_rating()` para quem entra pela primeira vez; `preview_invite` expõe apenas o nome do grupo — constituição, princípio V) em supabase/migrations/0017_rpc_invite_links.sql (o número 0014 já foi usado) — *Nota (2026-12-17): aplicada no banco local com `supabase migration up`, e tipos regenerados (`npm run db:types`). Os 44 testes da T058 só rodam depois da T062 (adaptador); antes disso, uma verificação descartável numa transação desfeita conferiu todos os caminhos: token de 32 caracteres base62 (≈ 190 bits), prévia para cada situação, entrada com 6 notas padrão, auditoria `member_joined`, aceite repetido sem efeito, volta sem duplicar a participação e recusa do removido. A revogação recebe `group_id` e `link_id`: link que não é do grupo → `INVITE_INVALID`. A listagem dos links não tem RPC (o RLS já restringe a organizadores); o adaptador confere o papel antes, como no `updateGroup`. Quem volta passa a ter `joined_at` = data da volta. Próxima migração: 0018*
- [X] T062 [US3] Implementar a parte de links de `InvitePort` (createInviteLink, listInviteLinks, revokeInviteLink, previewInvite, acceptInviteLink) em src/data/supabase/invites.ts — *Nota (2026-12-17): os 44 testes da T058 passam; suíte completa com 386 testes. Prova de que o gabarito funciona: com uma mutação temporária no banco local (quem volta pelo link virava organizador), exatamente o teste do gabarito falhou (esperava `player`, recebeu `organizer`); a função original foi restaurada em seguida. Os métodos do convite direto (US5) lançam erro de desenvolvimento apontando a T079. `readMyProfileId` passou a ser exportado de groups.ts, para não ser copiado. As respostas JSON da prévia e do aceite são conferidas campo a campo: formato inesperado vira erro, e não dado pela metade*
- [X] T063 [US3] Página `/convite/:token`: exibe apenas o nome do grupo, encaminha para cadastro/login preservando o token, confirmação em 1 toque e recusa; se já houver sessão, mostra com qual conta a pessoa entrará e oferece "trocar de conta" (sair e voltar ao convite); mensagens de link inválido e de removido, em src/app/routes/invite.tsx — *Nota (2026-12-17): 10 dos 11 cenários da T059 passam no Android e no iPhone; o que falta (gerar link) é da T065. Hooks novos em src/app/hooks/useInvites.ts: a prévia é a única leitura aberta a visitantes e a chave do cache leva o id da conta, então ela é buscada de novo ao entrar ou trocar de conta; aceitar invalida o cache de grupos da conta (`groupKeys.all`, que até aqui não tinha uso). `invitePath(token)` em paths.ts. "Trocar de conta" só navega depois que a saída termina, senão o login ainda veria a sessão antiga e voltaria direto ao convite. Quem saiu vê o botão "Voltar ao grupo"; quem já é membro vai direto ao grupo*
- [X] T064 [US3] Fazer cadastro e login voltarem para o destino preservado (token) em src/app/routes/signup.tsx e src/app/routes/login.tsx — *Nota (2026-12-17): nenhuma mudança de código; o comportamento já existia desde a T046 (cadastro) e a T047 (login): as duas páginas levam ao destino de `?redirect=` (filtrado por `safeRedirectTarget`) e o passam adiante ao trocar uma pela outra. Comprovado pelos cenários da T059 "pelo link, quem cria a conta volta para a confirmação" e "entrando pelo login aberto a partir do convite, volta à confirmação", que passam no Android e no iPhone. Depende de a confirmação de e-mail continuar desligada (`enable_confirmations: false`): se um dia for ligada, o cadastro não abre sessão e o destino precisa sobreviver ao clique no e-mail*
- [X] T065 [P] [US3] Página de gestão de links (gerar, copiar/compartilhar, revogar) para organizadores em src/app/routes/group-invites.tsx — *Nota (2026-12-17): os 11 cenários da T059 passam no Android e no iPhone. Acrescentado ao mesmo E2E o cenário "organizador revoga um link: depois de confirmar, ele sai dos links ativos", conferido com controle negativo (com a revogação desligada no banco local, ele falhou; a função foi restaurada). Ajuste no teste da T059: "organizador gera um link" passou a usar um grupo sem links, porque com dois endereços na tela o localizador do Playwright encontraria dois elementos. Revogar pede confirmação na própria linha (sem o `confirm()` do navegador). "Compartilhar" só aparece onde o navegador oferece a lista de apps (`navigator.share`). Copiar e compartilhar não têm teste automático (dependem de permissões do aparelho); conferir à mão. Hooks `useInviteLinks`, `useCreateInviteLink` e `useRevokeInviteLink` em src/app/hooks/useInvites.ts. Suíte completa: 386 testes no Vitest e 66 E2E*

**Checkpoint**: US1–US3 entregam o fluxo principal de entrada.

---

## Phase 6: User Story 4 - Ver membros do grupo (Priority: P1)

**Goal**: membro vê a lista de membros ativos com papel; não membro não vê nada.

**Independent Test**: abrir a lista como membro; tentar acessar como não membro.

### Tests for User Story 4 ⚠️

- [X] T066 [P] [US4] Testes de integração de visibilidade (SC-007): não membro não lê nenhuma linha de `groups`, `memberships`, `group_modalities`, `ratings`, `rating_changes` nem `invite_links` do grupo; membro lê só membros ativos e papéis; e-mail de outro membro nunca é retornado; um usuário logado NÃO consegue se inserir em `memberships` (nem alterar o próprio papel) diretamente, sem passar por convite (FR-012), em tests/integration/rls/visibility.test.ts — *Nota (2026-12-18): 21 testes, direto nas tabelas (sem adaptador), com clientes logados. Decisão do desenvolvedor: o RLS continua deixando um membro ativo ler TODOS os vínculos do grupo, inclusive os inativos (o histórico de partidas vai precisar deles); "só ativos" é regra da lista de membros, testada no `listMembers` da T067; um caso deixa a decisão escrita. Além do pedido, cobre `group_modality_attributes`, `member_modality_profiles`, o ex-membro que saiu e o jogador sem acesso aos links. Passaram de primeira porque o RLS existe desde a T024; controle negativo com três brechas temporárias no banco local (`groups` aberto a qualquer logado, coluna `email` liberada, `insert` em `memberships` liberado): falharam exatamente os 5 casos esperados e só eles; tudo foi revertido e conferido. Suíte completa: 407 testes*

### Implementation for User Story 4

- [X] T067 [US4] Implementar `MembershipPort.listMembers` e `getMember` em src/data/supabase/memberships.ts — *Herdado da T066: o RLS deixa membros lerem também os vínculos inativos, então `listMembers` PRECISA filtrar `status = 'active'` (FR-022, FR-037), com teste de integração que inclua um ex-membro no grupo* — *Nota (2026-12-18): sem tarefa de teste própria; como na T121, 12 testes de integração escritos antes e vistos falhando, em tests/integration/membership/member-port.test.ts (grupo com um ex-membro que saiu e outro removido). Lista ordenada por nome; quem não é membro ativo → `NOT_A_MEMBER`; `getMember` de vínculo inativo, de outro grupo ou inexistente → `NOT_A_MEMBER` (mesma resposta, não revela se existe). Notas do detalhe na ordem dos atributos. `readMyRole` (papel de quem está logado, ou `NOT_A_MEMBER`) mora aqui e o adaptador de convites passou a usá-lo. `avatarUrl` sai sempre nulo até existir o bucket de fotos (T089/T091). Métodos de US5/US6 lançam erro de desenvolvimento (T078, T085). Para poupar o limite de logins do Auth local, `createTestUser` ganhou `signIn: false` (conta que só existe como dado). Suíte completa: 419 testes*
- [X] T068 [US4] Hooks de membros em src/app/hooks/useMembers.ts — *Nota (2026-12-18): `useMembers(groupId)` e `useMember(groupId, membershipId)`. As chaves do cache ficam debaixo de `groupKeys.all(userId)`: entrar por convite (que já manda buscar de novo os grupos da conta) também atualiza a lista de membros. Sem teste próprio, como os outros hooks (só repassam à porta); a página (T069) e o E2E cobrem o uso*
- [X] T069 [P] [US4] Página de lista de membros com papel e sinalização "não avaliado" em src/app/routes/group-members.tsx — *Nota (2026-12-18): decisão do desenvolvedor: `MemberSummary` ganhou `isUnrated` ("não avaliado" em alguma modalidade do grupo), para a lista não buscar o detalhe de cada membro; ports.ts e contracts/data-layer.md mudaram juntos, e o `listMembers` lê a marca na mesma consulta (2 testes de integração novos, vistos falhando). E2E novo em tests/e2e/group-members.spec.ts, escrito antes da página: 4 cenários (link a partir da página do grupo, papel de cada membro, marca para quem não foi avaliado, sem marca para quem já foi), passando no Android e no iPhone; o da navegação já passava, porque o link existe desde a T056. Os membros não levam ao detalhe ainda: a página do membro é da US5. Quem não é membro vê a mensagem do erro até a T070. Suíte do Vitest: 421 testes*
- [X] T070 [US4] Página "sem acesso" para grupo inexistente ou de que não é membro (sem revelar se o grupo existe) em src/app/routes/no-access.tsx — *Nota (2026-12-18): não é uma rota própria: as páginas de grupo (início, membros, links de convite) a mostram no lugar do conteúdo quando a porta responde `NOT_A_MEMBER`, mantendo o endereço. Texto único em `noAccessTexts`, igual para "não participo" e "o grupo não existe". E2E novo em tests/e2e/no-access.spec.ts, escrito antes e visto falhando: 5 cenários (não membro no grupo, sem o nome do grupo na tela, grupo inexistente com a MESMA página, não membro na lista de membros, link para Meus grupos), passando no Android e no iPhone. Suíte completa: 421 no Vitest e 84 E2E*

**Checkpoint**: todas as histórias P1 prontas — MVP utilizável.

---

## Phase 7: User Story 5 - Gerenciar membros e papéis (Priority: P2)

**Goal**: organizador convida diretamente, promove/rebaixa, edita participação e remove membros (inclusive outros organizadores).

**Independent Test**: convidar diretamente como organizador, rebaixar, editar participação, remover; jogador não consegue nada disso.

### Tests for User Story 5 ⚠️

- [ ] T071 [P] [US5] Testes de unidade de permissões (quem pode promover, rebaixar, remover, editar participação e configurar; organizador nunca edita dados de conta) em tests/unit/domain/group/permissions.test.ts
- [ ] T072 [P] [US5] Testes de integração de papéis e remoção: jogador recebe `FORBIDDEN`; último organizador não é rebaixado nem removido (`LAST_ORGANIZER`); organizador remove outro organizador diretamente; remoção preserva perfil e histórico, em tests/integration/membership/roles-removal.test.ts — *Gabarito (decidido em 2026-12-17): o resultado esperado da remoção (situação final ou código de recusa) vem de `removeFromGroup` de src/domain/membership/transitions.ts, como na T058. `LAST_ORGANIZER` não está no domínio (depende dos outros membros) e continua escrito à mão*
- [ ] T073 [P] [US5] Testes de integração do convite direto: `find_account_for_invite` só para organizador, só correspondência exata por e-mail ou nome de usuário, devolve apenas nome e foto; já membro → `ALREADY_MEMBER`; aceitar aplica o papel definido e desfaz o bloqueio de removido, em tests/integration/membership/direct-invites.test.ts — *Gabarito (decidido em 2026-12-17): o resultado esperado ao aceitar (situação final ou código de recusa) vem de `joinByDirectInvite` de src/domain/membership/transitions.ts, como na T058*
- [ ] T074 [P] [US5] Testes de integração de edição de participação: só organizador altera posição e notas; notas fora da escala são recusadas; cada alteração gera linha em `rating_changes` com `changed_by` e `reason = manual`; organizador não consegue alterar `profiles` de outro, em tests/integration/membership/participation.test.ts

### Implementation for User Story 5

- [ ] T075 [P] [US5] Implementar regras de permissão em src/domain/group/permissions.ts
- [ ] T076 [US5] RPCs `set_member_role`, `remove_member` e `update_participation` em supabase/migrations/0015_rpc_membership.sql — *Números 0014 a 0017 já usados: criar com o PRÓXIMO número livre (hoje 0018), e não com o desta tarefa; o mesmo vale para T077, T089 e as migrações seguintes*
- [ ] T077 [US5] RPCs `find_account_for_invite`, `send_direct_invite` e `respond_direct_invite` em supabase/migrations/0016_rpc_direct_invites.sql — *Usar o próximo número livre de migração (ver T076)*
- [ ] T078 [US5] Completar `MembershipPort` (setRole, removeMember, updateParticipation) em src/data/supabase/memberships.ts
- [ ] T079 [US5] Completar `InvitePort` (findAccountForInvite, sendDirectInvite, listMyPendingDirectInvites, respondDirectInvite) em src/data/supabase/invites.ts
- [ ] T080 [P] [US5] Página de detalhe do membro (papel, posição, notas por atributo; edição só para organizador; dados de conta só leitura) em src/app/routes/member-detail.tsx — *Da T069: fazer cada item da lista de membros (src/app/routes/group-members.tsx) levar a esta página, com cenário no E2E tests/e2e/group-members.spec.ts*
- [ ] T081 [US5] Convite direto na página de convites (busca exata, escolha de papel, "não encontrado — envie o link") em src/app/routes/group-invites.tsx
- [ ] T082 [P] [US5] Lista de convites diretos pendentes com aceitar/recusar, exibindo apenas o nome do grupo (constituição, princípio V), em src/app/components/PendingInvites.tsx

---

## Phase 8: User Story 6 - Sair de um grupo (Priority: P2)

**Goal**: membro sai do grupo; único organizador é impedido; quem saiu pode voltar por link.

**Independent Test**: sair como jogador; tentar sair como único organizador; voltar por link.

### Tests for User Story 6 ⚠️

- [ ] T083 [P] [US6] Testes de integração de `leave_group`: membro sai → `inactive(left)` e deixa de ler o grupo; único organizador → `LAST_ORGANIZER`; volta por link válido com perfil restaurado, em tests/integration/membership/leave-group.test.ts — *Gabarito (decidido em 2026-12-17): o resultado esperado da saída (situação final ou código de recusa) vem de `leaveGroup` de src/domain/membership/transitions.ts, como na T058. `LAST_ORGANIZER` não está no domínio (depende dos outros membros) e continua escrito à mão*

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
- [ ] T088 [P] [US7] Testes de integração de `delete-account`: único organizador → `SOLE_ORGANIZER` com a lista de grupos; caso contrário `name`, `email`, `username`, `avatar_path` = nulo, `deleted_at` preenchido, participações `inactive(account_deleted)`, usuário removido do Auth; novo cadastro com o mesmo e-mail é conta nova, em tests/integration/account/delete-account.test.ts — *Gabarito (decidido em 2026-12-17): a situação final de cada participação vem de `closeByAccountDeletion` de src/domain/membership/transitions.ts, como na T058, incluindo as participações que já estavam inativas (research R9)*

### Implementation for User Story 7

- [ ] T089 [US7] Bucket de fotos de perfil com políticas (cada usuário escreve só na própria pasta; membros de grupos em comum leem) em supabase/migrations/0018_storage_avatars.sql — *Usar o próximo número livre de migração (ver T076): a US5 vem antes e deve ocupar o 0018*
- [ ] T090 [US7] Edge Function `delete-account` (research R9) em supabase/functions/delete-account/index.ts
- [ ] T091 [US7] Implementar `AccountPort` (getMyProfile, updateMyProfile, uploadMyAvatar, deleteMyAccount) em src/data/supabase/account.ts — *Da T067: converter `profiles.avatar_path` em endereço da foto também em src/data/supabase/memberships.ts (`toMemberSummary` hoje devolve `avatarUrl: null`), com teste* (da T024: `Profile.email` vem da sessão do Auth, porque a coluna `profiles.email` não é exposta pela API; trocar o e-mail é pelo Auth, e o gatilho da T022 sincroniza)
- [ ] T092 [US7] Página "Minha conta" (editar dados, foto, excluir conta com confirmação e lista de grupos bloqueantes) em src/app/routes/account.tsx
- [ ] T093 [P] [US7] Exibir "usuário removido" para perfis com `deleted_at` em src/app/components/MemberName.tsx

---

## Phase 10: User Story 8 - Participar de vários grupos (Priority: P2)

**Goal**: uma conta, vários grupos, alternância a qualquer momento, notas isoladas por grupo e modalidade.

**Independent Test**: conta em dois grupos; alternar; notas de um não aparecem no outro.

### Tests for User Story 8 ⚠️

- [ ] T094 [P] [US8] Testes de integração de isolamento: membro de dois grupos lê as notas de cada um apenas dentro do respectivo grupo; organizador de um grupo não altera nada no outro, em tests/integration/groups/multi-group-isolation.test.ts

### Implementation for User Story 8

- [ ] T095 [P] [US8] Completar a página "Meus grupos" criada na T123 (que já tem a lista, a entrada em cada grupo e o botão "Novo grupo") com os convites diretos pendentes, em src/app/routes/groups.tsx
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
- [X] T115 [P] Workflow de CI com lint, testes de unidade/propriedade e build em cada push em .github/workflows/ci.yml; após o build, um passo que FALHA a CI se `dist/` contiver uma chave secreta (`sb_secret_` **seguido do valor**) ou o nome `SUPABASE_SECRET_KEY` — defesa automática contra a chave secreta chegar ao navegador (decidido em 2026-12-04, após a verificação manual da T034). Conferir o passo com um controle negativo: com um arquivo de teste contendo uma chave secreta falsa em `dist/`, a CI precisa falhar — *Nota (2026-12-17): antecipada da fase 14 para proteger o PR da US1/US2. A redação original procurava só o prefixo `sb_secret_`, mas ele existe em todo build (trava do client.ts e biblioteca do Supabase) e a CI falharia sempre. A verificação fica em scripts/check-dist-secrets.mjs (`npm run check:dist`), com o controle negativo em tests/unit/scripts/check-dist-secrets.test.ts. A CI do GitHub não usa `.env`, então só pega chave escrita no código; para pegar chave posta por engano em uma variável do Cloudflare, o comando de build de lá precisa ser `npm run build && npm run check:dist` (T119). A CI também confere a formatação (`format:check`). Integração e E2E continuam locais, pois precisam do Supabase ligado*
- [ ] T116 [P] Roteamento SPA no Cloudflare Pages (redirecionar todas as rotas para index.html) em public/_redirects
- [ ] T117 [P] Revisão de acessibilidade e uso em tela de celular (rótulos, foco, contraste com as cores da marca, alvos de toque) nas páginas de src/app/routes/
- [ ] T118 Revisão de segurança: conferir que toda tabela tem RLS ativa, que funções SECURITY DEFINER têm `search_path` fixo e que nenhum e-mail de terceiro sai do banco; registrar em specs/001-groups-members/security-review.md
- [ ] T119 [P] Documentar configuração de produção e comandos do dia a dia no README.md, incluindo a ordem obrigatória do e-mail (configurar SMTP do Brevo → editar modelos pt-BR → testar entrega no Gmail e no Outlook), a habilitação do repasse de IP (`Sb-Forwarded-For`) no projeto Supabase, Cloudflare Pages (comando de build `npm run build && npm run check:dist`, ver T115), `supabase db push` e o workflow de manutenção (spike-notes, itens b e c)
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
