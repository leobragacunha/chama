# Quickstart: validar a feature 001 (Grupos e membros)

Guia para rodar o projeto localmente e provar que a feature funciona. Detalhes de dados e
contratos: [data-model.md](data-model.md), [contracts/](contracts/).

## Pré-requisitos (todos gratuitos)

- Node.js LTS (22 ou superior) e npm
- Docker Desktop (com WSL 2 no Windows) — necessário para o Supabase local
- Supabase CLI (`npx supabase` funciona sem instalação global)
- Git

## Subir o ambiente local

```bash
npm install
npx supabase start          # sobe Postgres, Auth, Storage e servidor de e-mail local (Docker)
npx supabase db reset       # aplica as migrações e a semente (catálogo com futsal)
npm run dev                 # app em http://localhost:5173
```

`npx supabase start` mostra a URL local, as chaves e o endereço do **servidor de e-mail local**
(Inbucket/Mailpit), onde aparecem os e-mails de recuperação de senha. Copie URL e chave pública
para `.env.local` (modelo em `.env.example`; nunca versionar segredos).

## Rodar os testes

```bash
npm run test:unit           # Vitest — domínio (unidade + propriedade); não precisa de Docker
npm run test:integration    # Vitest contra o Supabase local — RLS, RPCs, gatilhos
npm run test:e2e            # Playwright — fluxos críticos no navegador
npm test                    # unidade + integração
```

## Cenários de validação manual

| # | Passos | Resultado esperado | Spec |
|---|---|---|---|
| 1 | Cadastrar com nome, e-mail e senha; sair; entrar com o e-mail e depois com o nome de usuário | Ambos os logins funcionam | US1 |
| 2 | Entrar com senha errada | Mensagem genérica, sem dizer o que está errado | FR-004 |
| 3 | "Esqueci a senha" → abrir o e-mail no servidor local → redefinir | Login com a nova senha funciona | US1, FR-005 |
| 4 | Criar grupo "Futsal da firma" | Futsal com escala 0–100, 6 atributos, 3×4, 12 vagas; você é organizador | US2, FR-025a |
| 5 | Gerar link de convite e abrir em janela anônima → cadastrar | Após o cadastro, aparece a confirmação; ao confirmar, entra como jogador com notas 60 e "não avaliado" | US3, FR-028 |
| 6 | Abrir o mesmo link já sendo membro | Vai direto ao grupo, sem duplicar | FR-015 |
| 7 | Revogar o link e abri-lo de novo | "Link inválido", com orientação para procurar o organizador | FR-016 |
| 8 | Remover o jogador; ele abre um link válido | Acesso negado; só volta por convite direto, com notas preservadas | FR-018, FR-037 |
| 9 | Jogador sai por conta própria e abre um link válido | Volta ao grupo com perfil restaurado | US6 |
| 10 | Único organizador tenta sair, se rebaixar ou excluir a conta | Bloqueado, pedindo para promover outro | FR-010, FR-036 |
| 11 | Mudar a escala de 0–100 para 0–5 | Nota 60 vira 3; 70 vira 4; histórico de notas registra a mudança | FR-029, princípio V |
| 12 | Adicionar um atributo | Todos recebem 60% da escala e voltam a "não avaliado" | FR-028 |
| 13 | Com dois organizadores: pedir exclusão do grupo; o outro recusa; pedir de novo; o outro confirma | Primeiro pedido cancelado; segundo exclui o grupo; links passam a ser inválidos | US11 |
| 14 | Tentar excluir a modalidade futsal | Bloqueado, sugerindo excluir o grupo | FR-035 |
| 15 | Usuário de fora tenta abrir `/grupos/<id>` de um grupo alheio | Nenhum dado exibido | FR-023, SC-007 |

## Publicação (custo zero)

- Front-end: Cloudflare Pages ligado ao repositório GitHub (build `npm run build`, saída `dist/`).
- Supabase: projeto gratuito; migrações aplicadas com `npx supabase db push`.
- Auth: configurar SMTP do Brevo e modelos de e-mail em pt-BR (research R7).
- Manter ativo: workflow agendado do GitHub Actions (research R3).
