# Input para /speckit.plan

> **Preencha antes de rodar o `/speckit.plan` pela primeira vez.** Os itens marcados com `?` ainda precisam ser decididos. Se você não tiver preferência, deixe "sem preferência — recomende" e o Claude Code vai propor opções com prós e contras.

## Plataforma
- Tipo de app: PWA / web responsivo, mobile-first e instalável na tela inicial.
- Prioridade de sistemas: Android e iOS via navegador (Chrome e Safari); desktop funciona, mas não é prioridade.

## Stack
- Front-end: React + Vite + TypeScript, com suporte a PWA. Biblioteca de UI: Tailwind CSS + shadcn/ui.
- Back-end / API: Supabase (BaaS) no MVP. Possível migração futura para back-end próprio (Django, FastAPI ou Node.js), então:
  - nenhum componente de UI acessa o Supabase diretamente; todo acesso passa por uma camada de dados (repositórios/serviços) substituível;
  - regras de negócio ficam em um módulo de domínio em TypeScript puro, sem dependência de framework nem do Supabase.
- Banco de dados: PostgreSQL (Supabase), com esquema versionado em migrações SQL no repositório.
- Autenticação: Supabase Auth (ver feature 001: e-mail ou nome de usuário + senha; recuperação de senha por link no e-mail). O plano deve avaliar o login por nome de usuário. Telefone, WhatsApp e SMS estão no backlog da spec 001 (BL-001 a BL-003); o plano deve apenas não impedir sua adição futura.
- Hospedagem: front-end em hospedagem estática gratuita (sem preferência, recomende); Supabase no plano gratuito.
- Testes (o desenvolvedor está aprendendo testes; o plano deve explicar a estratégia e justificar cada tipo):
  - Unidade: Vitest, para o módulo de domínio (regras de negócio puras).
  - Propriedade: fast-check com Vitest, para invariantes do balanceamento e da conversão de escala.
  - Integração: Vitest contra o Supabase local, incluindo testes de permissão (quem pode ver e alterar o quê).
  - Ponta a ponta: Playwright, apenas para os fluxos críticos (cadastro, convite por link, entrada no grupo).
  - Fluxo de trabalho: TDD (vermelho → verde → refatorar) para regras de negócio.

## Restrições
- Orçamento de infraestrutura no início: **custo zero**. Funcionalidades que dependam de serviço pago (ex.: envio de mensagens por WhatsApp ou SMS) NÃO serão implementadas por ora: devem ser sinalizadas e documentadas como implementação futura, e o plano deve prever o ponto de extensão para adicioná-las depois.
- Quem vai manter o código: eu sozinho, com ajuda do Claude Code.
- Experiência prévia: React, Vite e Supabase. Objetivo de aprendizado: back-end (Django, FastAPI ou Node.js) em fases futuras.

## Requisitos não funcionais (já definidos)
- Mobile-first; interface em português (Brasil).
- Grupos de até ~30 membros; volume baixo de dados no MVP.
- Atualização da lista de presença perceptivelmente em tempo real (ou com atualização simples ao abrir a tela).
- O algoritmo de divisão de times deve ser um módulo isolado, puro e coberto por testes (constituição, princípio III).
- Configuração de modalidade armazenada como dados (constituição, princípio II).

## Texto sugerido para colar no comando

```
/speckit-plan Use o conteúdo de speckit-inputs/99-plan-stack.md. Resumo: PWA mobile-first com React + Vite +
TypeScript, Tailwind CSS + shadcn/ui, Supabase (Postgres, Auth, Realtime) atrás de uma camada de dados
substituível, para permitir migrar no futuro para Django, FastAPI ou Node.js. Regras de negócio em um módulo
de domínio em TypeScript puro, com testes de unidade, de propriedade, de integração (incluindo permissões)
e ponta a ponta nos fluxos críticos, explicando a estratégia de testes. A configuração da modalidade
(futsal) é carregada como dados. Custo zero de infraestrutura: o que depender de serviço pago vai para o backlog.
```
