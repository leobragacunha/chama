Feature: Grupos e membros

## Contexto
Amigos que jogam futsal juntos precisam de um espaço comum no app — o "grupo" — onde ficam os membros, as partidas e as avaliações. É a base de todas as outras funcionalidades. No MVP, todo grupo é da modalidade futsal.

## Histórias de usuário

### US1 — Criar um grupo (P1)
Como organizador, quero criar um grupo informando nome e, opcionalmente, local e horário habituais, para reunir meus amigos no app.

Cenários de aceitação:
- Dado que estou logado, quando crio um grupo com um nome, então o grupo é criado com a modalidade futsal e eu me torno seu organizador.
- Dado que tento criar um grupo sem nome, então o app impede e indica o campo obrigatório.

### US2 — Convidar amigos (P1)
Como organizador, quero gerar um link de convite para compartilhar no WhatsApp do grupo, para que os amigos entrem sem eu precisar cadastrá-los um a um.

Cenários de aceitação:
- Dado um grupo, quando gero o convite, então recebo um link compartilhável.
- Dado um link válido, quando um amigo o abre e faz login, então ele entra no grupo como jogador.
- Dado que já sou membro, quando abro o link novamente, então apenas sou levado ao grupo, sem duplicar meu vínculo.
- Dado que o organizador revogou o link, quando alguém tenta usá-lo, então o acesso é negado. [NEEDS CLARIFICATION: links expiram automaticamente?]

### US3 — Ver membros do grupo (P1)
Como membro, quero ver a lista de membros do grupo, para saber quem faz parte.

### US4 — Gerenciar papéis e membros (P2)
Como organizador, quero promover outro membro a organizador e remover membros, para dividir a gestão e manter o grupo atualizado.

Cenários de aceitação:
- Dado que sou o único organizador, quando tento sair do grupo, então o app exige que eu promova outro organizador antes.
- Dado que removo um membro, então ele deixa de ver o grupo, mas o histórico de partidas passadas continua consistente.

### US5 — Participar de vários grupos (P2)
Como usuário, quero fazer parte de mais de um grupo (ex.: futsal da firma e futsal da faculdade) e alternar entre eles.

### US6 — Configurar a modalidade do grupo (P2)
Como organizador, quero ajustar a configuração da modalidade do meu grupo (ex.: atributos, pesos, escala de notas, vagas por partida, número de times), para que o app reflita o jeito que a minha turma joga.

Cenários de aceitação:
- Dado que crio um grupo, então ele já começa com a configuração padrão da modalidade.
- Dado que sou organizador, quando altero a configuração da modalidade, então a mudança vale apenas para o meu grupo.
- Dado que sou jogador (não organizador), então não consigo alterar a configuração da modalidade, apenas visualizá-la.

## Requisitos funcionais
- FR-001: O sistema deve permitir criar grupos com nome obrigatório e local/horário opcionais.
- FR-002: Todo grupo deve estar vinculado a uma modalidade; no MVP, apenas futsal está disponível.
- FR-003: Quem cria o grupo torna-se organizador.
- FR-004: Um grupo deve ter pelo menos um organizador em todo momento.
- FR-005: O sistema deve gerar link de convite que permita entrar no grupo após login.
- FR-006: Um usuário pode ser membro de vários grupos; atributos e avaliações são por grupo (por membro), não globais.
- FR-007: Somente membros podem ver dados do grupo.
- FR-008: Autenticação: [NEEDS CLARIFICATION: login por Google/Apple, telefone ou e-mail?]
- FR-009: Todo grupo é criado com a configuração padrão da modalidade, que pode ser personalizada; a configuração de um grupo não afeta outros grupos.
- FR-010: Somente organizadores do grupo podem alterar a configuração das modalidades do grupo; demais membros apenas a visualizam.

## Fora de escopo
- Grupos públicos/descobríveis.
- Escolha de modalidade diferente de futsal (a estrutura deve suportar, mas a interface não oferece).
- Chat no grupo.

## Critérios de sucesso
- SC-001: Um organizador cria um grupo e compartilha o convite em menos de 1 minuto.
- SC-002: Um amigo convidado entra no grupo em menos de 1 minuto a partir do clique no link.
