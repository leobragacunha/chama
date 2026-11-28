# Implementation Plan: Grupos e membros

**Branch**: `001-groups-members` | **Date**: 2026-11-25 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-groups-members/spec.md`

## Summary

Primeira feature do Chama e base de todas as outras: conta do usuário (cadastro, login por e-mail
ou nome de usuário, recuperação de senha por e-mail, exclusão de conta), grupos privados com uma
modalidade configurável (futsal no MVP), convites por link e diretos, gestão de membros e papéis,
e exclusão de modalidade/grupo com confirmação de todos os organizadores.

Abordagem técnica: PWA React + Vite + TypeScript sobre Supabase (Postgres, Auth, Storage, Edge
Functions), com **custo zero**. Regras de negócio em um módulo de domínio em TypeScript puro; o
banco é a fronteira de segurança (RLS + RPCs transacionais). Todo acesso a dados passa por portas
substituíveis, para permitir migrar no futuro para Django, FastAPI ou Node.js. Detalhes e motivos
em [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 6.0 (modo estrito; fixado em `~6.0` porque o typescript-eslint ainda não suporta a 7.0 — ver research R1) no front-end, no domínio e nas Edge Functions
(Deno); SQL (PostgreSQL 15+) nas migrações, RLS e RPCs. Node.js LTS 22+ para ferramentas.

**Primary Dependencies**: React 19, Vite, React Router, TanStack Query, React Hook Form, Zod,
Tailwind CSS v4, shadcn/ui (Radix), vite-plugin-pwa, @supabase/supabase-js.

**Storage**: PostgreSQL (Supabase), esquema em migrações SQL versionadas em `supabase/migrations/`;
Supabase Storage para fotos de perfil.

**Testing**: Vitest (unidade), fast-check (propriedade), Vitest + Supabase local (integração e
RLS), Playwright (E2E). Estratégia explicada em [research.md § R14](research.md#r14-estratégia-de-testes-explicada--o-desenvolvedor-está-aprendendo).

**Target Platform**: navegadores móveis modernos (Chrome Android, Safari iOS), instalável como PWA;
desktop funciona sem prioridade.

**Project Type**: aplicação web (PWA, SPA) com back-end como serviço.

**Performance Goals**: ações da feature concluídas dentro das metas da spec (SC-001: grupo + convite
< 1 min; SC-002: entrada pelo link < 1 min com conta, < 2 min com cadastro); telas respondem de
forma percebida como imediata em 4G.

**Constraints**: custo zero de infraestrutura (o que for pago vai para backlog); interface pt-BR,
código em inglês; mobile-first; nenhum componente importa o Supabase diretamente; nenhuma regra de
futsal no código (configuração como dados).

**Scale/Scope**: grupos de até ~30 membros; poucos grupos por usuário; volume baixo de dados no
MVP; ~14 telas (ver [contracts/routes-and-functions.md](contracts/routes-and-functions.md)).

## Constitution Check

*GATE: verificado antes da Fase 0 e revalidado após a Fase 1 (design). Resultado: **PASSA**.*

| Princípio / regra | Situação | Como o plano cumpre |
|---|---|---|
| I. Simplicidade incremental | ✅ | Só o escopo da spec; sem i18n, push, telefone ou recursos pagos. Itens futuros no backlog. Multi-grupo desde o MVP, como exige o princípio. |
| II. Núcleo agnóstico, configurável por grupo | ✅ **(declaração obrigatória)** | Catálogo `modalities` + `group_modalities` + atributos como dados; futsal é semente de migração; validação de configuração genérica no domínio; tabela já suporta várias modalidades por grupo. Nenhum nome de atributo, número de jogadores ou posição aparece em código. |
| III. Algoritmo de divisão isolado | ✅ **(declaração obrigatória)** | Não implementado nesta feature. O plano prepara o terreno: `src/domain/` sem dependências de framework e a configuração de times como dados. |
| IV. Justiça explicável | ✅ (n/a) | Sem divisão de times nesta feature. |
| V. Avaliações transparentes e auditáveis | ✅ | Notas visíveis a membros ativos; só organizadores editam; vale a mais recente (único por perfil+atributo); auditoria `rating_changes` por gatilho com quem/quando/motivo; não membros não veem nada (RLS). |
| VI. Mais rápido que o WhatsApp | ✅ | Link abre direto no navegador; cadastro curto (sem confirmação de e-mail no MVP); confirmação de entrada em 1 toque. |
| VII. Testes como contrato | ✅ | TDD no domínio; testes de propriedade; integração contra o banco real para permissões e invariantes; E2E nos fluxos críticos. Critérios de aceite da spec viram testes. |
| Restrições: pt-BR / inglês; mobile-first | ✅ | Strings da interface em pt-BR; identificadores em inglês. |
| Restrições: permissões mínimas | ✅ | Só organizadores convidam, configuram a modalidade e pedem exclusões (RLS + RPC). |
| Governança: leitura/alteração de `docs/` e `speckit-inputs/` | ✅ | Plano não altera essas pastas. |

## Project Structure

### Documentation (this feature)

```text
specs/001-groups-members/
├── spec.md
├── plan.md                         # este arquivo
├── research.md                     # decisões e estratégia de testes
├── data-model.md                   # tabelas, estados e RLS
├── quickstart.md                   # como rodar e validar
├── contracts/
│   ├── data-layer.md               # portas (contrato estável front ↔ back-end)
│   └── routes-and-functions.md     # rotas da PWA, Edge Functions e RPCs
├── checklists/requirements.md
└── tasks.md                        # gerado por /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── domain/                  # TypeScript puro: sem React, sem Supabase
│   ├── account/             # validação de cadastro, nome de usuário
│   ├── group/               # regras de grupo e papéis, permissões
│   ├── membership/          # transições de estado do membro
│   ├── modality/            # esquema de configuração, conversão de escala, nota padrão
│   ├── deletion/            # avaliação do pedido de exclusão
│   └── errors.ts            # DomainError e códigos
├── data/
│   ├── ports.ts             # interfaces (contracts/data-layer.md)
│   └── supabase/            # ÚNICO lugar que importa @supabase/supabase-js
├── app/
│   ├── routes/              # páginas (contracts/routes-and-functions.md)
│   ├── components/          # componentes da aplicação
│   ├── hooks/               # TanStack Query sobre as portas
│   └── strings/pt-BR.ts     # textos da interface
├── components/ui/           # componentes shadcn/ui
└── main.tsx

supabase/
├── migrations/              # esquema, RLS, gatilhos, RPCs, semente do catálogo
├── seed.sql                 # dados de desenvolvimento (usuários/grupos de exemplo)
└── functions/
    ├── login/
    └── delete-account/

tests/
├── unit/                    # domínio
├── property/                # fast-check
├── integration/             # Supabase local: RLS, RPCs, gatilhos
└── e2e/                     # Playwright
```

**Structure Decision**: projeto único (SPA + pasta `supabase/`), sem separar `frontend/` e
`backend/`: o back-end atual é configuração e SQL do Supabase. A separação que importa para a
migração futura é a de camadas (`domain` → `data/ports` → `data/supabase`), não a de repositórios.
Quando houver API própria, ela entra como `api/` e um novo adaptador `src/data/http/`.

## Complexity Tracking

> Não há violação da constituição. Registro abaixo as complexidades conscientes, para revisão.

| Complexidade | Por que é necessária | Alternativa mais simples rejeitada porque |
|---|---|---|
| Camada de portas/adaptadores | Migração futura para back-end próprio é objetivo declarado | Chamar o Supabase nos componentes tornaria a migração uma reescrita |
| Regras críticas também em RPCs do banco | Segurança e atomicidade não podem depender do cliente | Só no cliente seria inseguro; só no banco seria pouco portável e difícil de testar |
| 2 Edge Functions (`login`, `delete-account`) | Login por nome de usuário sem expor e-mails; apagar usuário do Auth exige privilégio de serviço | RPC pública vazaria e-mails; não há como apagar o usuário do Auth pelo cliente |

## Riscos e pontos a confirmar no início da implementação

Ver ⚠️ em [research.md](research.md): pausa do Supabase gratuito por inatividade (R3), limite de
tentativas de login via Edge Function (R6) e entrega de e-mails com SMTP gratuito (R7). O
`/speckit-tasks` deve começar por uma tarefa curta de verificação desses três pontos.

## Backlog gerado

BL-001 a BL-003 (spec) e BL-004 a BL-006 ([research.md § R15](research.md#r15-backlog-gerado-por-esta-fase-custo-ou-escopo)).
