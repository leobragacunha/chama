# Research: Grupos e membros (001)

**Data**: 2026-11-25 | **Spec**: [spec.md](spec.md) | **Plano**: [plan.md](plan.md)

Cada decisão segue o formato **Decisão / Motivo / Alternativas consideradas**. Itens marcados com
⚠️ dependem de comportamento de serviço externo e devem ser confirmados no início da implementação
(tarefa de "spike" no `tasks.md`).

---

## R1. Plataforma e front-end

- **Decisão**: PWA mobile-first com React + Vite + TypeScript (modo estrito), React Router para
  rotas, TanStack Query para estado vindo do servidor, React Hook Form + Zod para formulários e
  validação, `vite-plugin-pwa` para instalação na tela inicial.
- **Motivo**: stack que o desenvolvedor domina; abre direto do link de convite no navegador (sem
  loja), o que favorece o princípio VI. TanStack Query centraliza cache/recarregamento e esconde do
  componente de onde os dados vêm (ajuda a camada de dados substituível, R4).
- **Alternativas**: React Native/Expo (exige loja ou Expo Go, mais atrito no convite); Next.js (SSR
  desnecessário num app atrás de login, e acopla à hospedagem).
- **Versão do TypeScript (decidido na T004, 2026-11-26)**: fixada em `~6.0`. A 7.0 (reescrita nativa)
  foi instalada na T002, mas o typescript-eslint 8.x aceita apenas `<6.1`. Alternativas descartadas:
  forçar a instalação (`--legacy-peer-deps`, risco de lint quebrado) e trocar o ESLint por Oxlint
  (perde regras com informação de tipos). Rever quando o typescript-eslint suportar a 7.0.

## R2. Interface (UI)

- **Decisão**: Tailwind CSS v4 + shadcn/ui (Radix). Tema a partir de `assets/colors.json`
  (flame `#FF4F1A`, ink `#15161C`, cream `#F5F1EA`) e fonte Bricolage Grotesque (títulos).
  Textos da interface em pt-BR num módulo de strings simples (sem biblioteca de i18n — YAGNI).
- **Motivo**: componentes ficam no repositório e são editáveis; acessibilidade via Radix; leve para
  mobile.
- **Alternativas**: Mantine, MUI, Chakra (ver conversa de decisão; mais pesados ou menos
  customizáveis).

## R3. Back-end, banco e hospedagem (custo zero)

- **Decisão**: Supabase (plano gratuito): Postgres, Auth, Storage (foto de perfil) e Edge Functions.
  Front-end em **Cloudflare Pages** (gratuito, banda ilimitada, sem restrição de uso comercial).
- **Motivo**: zero custo, cobre todo o MVP. Postgres é portátil para Django/FastAPI/Node.
- **Alternativas**: Vercel Hobby (termos restringem uso comercial); Netlify (bom, mas limites de
  banda menores); Firebase (NoSQL dificulta migração futura para Postgres).
- ⚠️ **Risco — pausa por inatividade**: projetos gratuitos do Supabase são pausados após cerca de
  7 dias sem uso. Mitigação de custo zero: workflow agendado do GitHub Actions que faz uma consulta
  leve a cada poucos dias. Reativar manualmente pelo painel também é possível.

## R4. Camada de dados substituível (preparar migração de back-end)

- **Decisão**: arquitetura de "portas e adaptadores":
  - `src/domain/` — regras e tipos em TypeScript puro, sem React nem Supabase.
  - `src/data/ports.ts` — interfaces (repositórios/serviços) que a aplicação usa.
  - `src/data/supabase/` — única pasta que importa `@supabase/supabase-js`; implementa as portas.
  - Componentes React só falam com hooks (`src/app/hooks/`) que chamam as portas.
  - Regra verificada por lint (`no-restricted-imports`): nada fora de `src/data/supabase/` importa
    o Supabase.
- **Motivo**: trocar Supabase por uma API própria passa a significar escrever um novo adaptador
  (ex.: `src/data/http/`) que cumpre os mesmos contratos ([contracts/data-layer.md](contracts/data-layer.md)).
- **Alternativas**: chamar o Supabase direto nos componentes (mais rápido no início, migração
  dolorosa); começar já com API própria em FastAPI (mais aprendizado, MVP bem mais lento).

## R5. Onde ficam as regras de negócio

- **Decisão**: divisão em duas camadas, com papéis diferentes:
  1. **Domínio em TypeScript** (`src/domain/`): toda regra calculável — conversão de escala, nota
     padrão, validação de configuração, quem pode fazer o quê (para a interface), estado de um
     pedido de exclusão. É a fonte de verdade das regras e onde ficam os testes de unidade e de
     propriedade.
  2. **Banco (Postgres)**: a **fronteira de segurança** — RLS (quem lê/escreve o quê) e funções
     transacionais (RPC) para operações de vários passos que precisam ser atômicas ou que
     protegem invariantes (ex.: "sempre ≥ 1 organizador", aceitar convite, responder pedido de
     exclusão).
  - Quando um cálculo é necessário no servidor (ex.: conversão de escala), o domínio calcula no
    cliente e a RPC **aplica em uma transação**, validando permissão e limites (só organizadores;
    notas inteiras dentro da escala). Assim o cálculo fica em TS (portável) e a segurança no banco.
- **Motivo**: o cliente nunca é confiável para segurança; mas lógica de negócio espalhada em
  PL/pgSQL dificultaria a migração. As RPCs viram endpoints da futura API com o mesmo contrato.
- **Alternativas**: tudo em RPC/PLpgSQL (seguro, pouco portável e difícil de testar para quem está
  aprendendo); tudo no cliente (inseguro).

## R6. Login por e-mail **ou nome de usuário** (FR-003, FR-004)

- **Decisão**: Edge Function `login` que recebe `identifier` + `password`; se o identificador não
  tiver "@", resolve o e-mail pelo nome de usuário **no servidor** e chama o login por senha do
  Supabase Auth; devolve a sessão. Falha sempre com a mesma mensagem genérica.
- **Motivo**: o Supabase Auth só aceita e-mail (ou telefone). Resolver no servidor evita expor o
  e-mail de outras pessoas a partir do nome de usuário.
- **Alternativas**: RPC pública que devolve o e-mail de um nome de usuário (vaza e-mails —
  rejeitado); exigir só e-mail no login (contraria FR-003).
- ⚠️ **Risco — limite de tentativas**: chamadas da função saem de um mesmo IP; o limite de login do
  Supabase por IP pode ser atingido em picos. Aceitável no MVP (~30 usuários por grupo); a função
  repassa o IP do cliente quando possível. Login direto por e-mail não passa pela função.

## R7. E-mails do Auth (recuperação de senha) com custo zero

- **Decisão**: configurar **SMTP próprio gratuito** no Supabase Auth — **Brevo** (plano gratuito,
  ~300 e-mails/dia) com remetente verificado. Modelos de e-mail traduzidos para pt-BR.
- **Motivo**: ⚠️ o provedor de e-mail padrão do Supabase é só para testes (limite muito baixo e,
  em projetos novos, entrega apenas para endereços da equipe do projeto), então a recuperação de
  senha não funcionaria para usuários reais.
- **Alternativas**: Resend (gratuito, mas exige domínio próprio verificado — domínio tem custo);
  Amazon SES (exige cartão e sai do custo zero).
- **Confirmação de e-mail no cadastro**: **desativada no MVP** para não alongar o cadastro
  (SC-002: < 2 min incluindo cadastro). Risco aceito: alguém pode cadastrar e-mail digitado errado e
  ficar sem recuperação. Reavaliar após a validação; vira item de backlog se necessário.

## R8. Links de convite e convite direto

- **Decisão**:
  - Link: token aleatório de alta entropia (≥ 128 bits, codificado em base62) na rota
    `/convite/:token`. Revogável; não expira; vários por grupo.
  - Entrada pelo link via RPC `accept_invite_link(token)`: verifica token ativo, grupo existente,
    bloqueio de removidos (FR-018) e vínculo existente (FR-015); reativa perfil inativo (FR-037).
  - Convite direto: busca **exata** por e-mail ou nome de usuário (`find_account_for_invite`),
    devolvendo apenas nome e foto — nunca lista nem busca parcial (evita enumeração de contas).
    O convite aparece dentro do app para a pessoa convidada (sem e-mail/push no MVP).
- **Motivo**: links curtos e impossíveis de adivinhar; regras de entrada atômicas no banco.
- **Alternativas**: código curto de 6 dígitos (fácil de adivinhar); enviar convite direto por
  e-mail (consome cota de SMTP; pode virar backlog).

## R9. Exclusão de conta (FR-036) e histórico "usuário removido"

- **Decisão**: Edge Function `delete-account` (precisa de privilégio de serviço para apagar o
  usuário do Auth). Passos numa transação: bloqueia se for único organizador de algum grupo; apaga
  dados pessoais do perfil (nome, e-mail, nome de usuário, foto) e marca `deleted_at`; inativa
  todas as participações; apaga o usuário do Auth. O perfil anonimizado continua existindo para
  que o histórico mostre "usuário removido".
- **Motivo**: atende LGPD (eliminação de dados pessoais) sem quebrar o histórico dos grupos.
- **Alternativas**: apagar tudo em cascata (quebra histórico); só desativar a conta (não atende LGPD).

## R10. Configuração da modalidade como dados (princípio II)

- **Decisão**:
  - Catálogo do sistema `modalities` com `default_config` (JSON) — futsal semeado por migração a
    partir de um arquivo versionado (FR-025a).
  - Configuração do grupo em `group_modalities` (escala, nota padrão em %, local/horário habituais,
    parâmetros de partida em JSON validado pelo domínio) e atributos como linhas
    (`group_modality_attributes`), porque as notas referenciam atributos e a exclusão é em cascata
    (FR-027).
  - Validação da configuração por esquema Zod no domínio, genérico por modalidade.
- **Motivo**: nada de futsal no código do núcleo; um esporte novo é só um novo registro de catálogo.
- **Alternativas**: tudo em um único JSON (dificulta integridade das notas por atributo); colunas
  fixas por esporte (viola o princípio II).

## R11. Conversão de escala e nota padrão (FR-028, FR-029, FR-029a)

- **Decisão**: função pura `convertRating(value, from, to)` =
  `clamp(roundHalfUp(value / from.max × to.max), to.min, to.max)`; nota padrão =
  `clamp(roundHalfUp(pct × scale.max), min, max)` (60% de 100 = 60; de 5 = 3). Notas sempre inteiras.
- **Motivo**: segue literalmente a regra decidida ("fração do valor máximo", empate arredonda para
  cima). O `clamp` garante que escalas que começam em 1 não produzam notas fora da faixa.
- **Alternativas**: conversão linear pelo intervalo `(v − min)/(max − min)` (mais "correta"
  matematicamente, mas contradiz o exemplo e a nota padrão já acordados).

## R12. Pedido de exclusão (FR-031 a FR-035)

- **Decisão**: tabelas `deletion_requests` + `deletion_request_responses`. RPC `respond_deletion_request`
  registra a resposta; uma recusa cancela; quando todos os organizadores **atuais** confirmaram, a
  mesma transação executa a exclusão. Ao promover/rebaixar/remover organizadores, a RPC de
  resposta reavalia o conjunto exigido (o domínio tem a função pura `evaluateDeletionRequest`).
- **Motivo**: a decisão depende de várias pessoas e precisa ser atômica; o cálculo do estado fica
  testável no domínio.
- **Alternativas**: votação por contagem fixa no momento do pedido (contraria "organizadores atuais").

## R13. Auditoria de notas (princípio V)

- **Decisão**: tabela `rating_changes` gravada por gatilho do banco a cada criação/alteração de nota
  (quem, quando, valor anterior, valor novo, motivo: edição manual, novo atributo, conversão de escala).
- **Motivo**: a constituição exige registro de data/hora e organizador; gatilho garante que nenhuma
  alteração escape do log.
- **Alternativas**: log gravado pelo cliente (pode ser esquecido ou burlado).

## R14. Estratégia de testes (explicada — o desenvolvedor está aprendendo)

A ideia é a **pirâmide de testes**: muitos testes pequenos e rápidos embaixo, poucos grandes e
lentos em cima. Cada tipo responde uma pergunta diferente:

| Tipo | Pergunta que responde | Ferramenta | O que cobre nesta feature |
|---|---|---|---|
| **Unidade** | "Esta regra calcula certo?" | Vitest | `src/domain/**`: conversão de escala, nota padrão, validação de cadastro/configuração, permissões, estado do pedido de exclusão |
| **Propriedade** | "Esta regra vale para **qualquer** entrada?" | fast-check + Vitest | Conversão sempre gera inteiro dentro da escala; converter para a mesma escala não muda a nota; nota padrão sempre dentro da faixa; pedido de exclusão só conclui com todos os organizadores atuais |
| **Integração** | "O banco e as permissões se comportam como o domínio espera?" | Vitest + Supabase local (CLI) | RLS: não membro não lê nada do grupo (FR-023/SC-007); jogador não edita membro nem configuração; último organizador não sai/rebaixa; aceitar convite (revogado, removido, já membro, reativação); auditoria de notas; exclusão de conta e de grupo |
| **Ponta a ponta (E2E)** | "Uma pessoa real consegue completar o fluxo?" | Playwright | Cadastro pelo link de convite → confirmação → entrar no grupo; login por nome de usuário; recuperação de senha (e-mail capturado pelo servidor de e-mail local do Supabase) |

- **Fluxo**: TDD nas regras de negócio — escrever o teste, vê-lo falhar (vermelho), escrever o
  mínimo para passar (verde), melhorar o código (refatorar).
- **Por que integração contra o banco real (local) e não "mocks"**: as permissões vivem no
  Postgres (RLS); um mock não provaria que um usuário de fora realmente não lê os dados.
- **Pré-requisito**: Docker Desktop (gratuito para uso pessoal) para rodar o Supabase local.
- **Alternativas**: pgTAP para testar RLS em SQL (bom, mas é mais uma linguagem para aprender agora;
  pode entrar depois); só E2E (lento e frágil).

## R15. Backlog gerado por esta fase (custo ou escopo)

Além de BL-001 a BL-003 da spec:
- **BL-004 — Domínio próprio de e-mail** (ex.: `chama.app`): melhora a entrega e permite Resend. Custo anual.
- **BL-005 — Confirmação de e-mail no cadastro**: reavaliar após validação (ver R7).
- **BL-006 — Convite direto notificado por e-mail**: consome cota de SMTP.
