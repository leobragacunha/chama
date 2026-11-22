Feature: Grupos e membros

## Contexto
Amigos que jogam futsal juntos precisam de um espaço comum no app — o "grupo" — onde ficam os membros, as partidas e as avaliações. É a base de todas as outras funcionalidades. No MVP, cada grupo tem exatamente uma modalidade, e futsal é a única disponível; o modelo deve estar preparado para grupos com várias modalidades no futuro.

Esta feature também cobre a conta do usuário (cadastro, login e recuperação de senha), pois é pré-requisito para entrar em grupos.

## Histórias de usuário

### US1 — Criar conta e acessar o app (P1)
Como pessoa convidada para um grupo (ou que quer criar um), quero criar minha conta e entrar no app, para participar dos grupos.

Cenários de aceitação:
- Dado que não tenho conta, quando me cadastro informando nome, e-mail OU telefone, nome de usuário, e senha, então minha conta é criada. 
- Dado que tento me cadastrar com e-mail, nome de usuário ou telefone já usados por outra conta, então o app impede e indica o campo em conflito.
- Dado que tenho conta, quando informo e-mail, nome de usuário ou telefone junto com a senha correta, então entro no app.
- Dado que esqueci minha senha, quando solicito a recuperação informando meu e-mail, então recebo um e-mail com link para redefinir a senha; após redefinir, consigo entrar com a nova senha.

### US2 — Criar um grupo (P1)
Como organizador, quero criar um grupo informando nome (obrigatório), descrição (opcional) e modalidade (obrigatória), para reunir meus amigos no app.

Cenários de aceitação:
- Dado que estou logado, quando crio um grupo com nome e modalidade, então o grupo é criado com a configuração padrão da modalidade e eu me torno seu organizador.
- Dado que estou criando um grupo, então futsal é a única modalidade disponível para seleção, e só é possível escolher uma.
- Dado que tento criar um grupo sem nome, então o app impede e indica o campo obrigatório.
- Dado que tento criar um grupo sem modalidade, então o app impede e indica o campo obrigatório.

### US3 — Convidar amigos por link (P1)
Como organizador, quero gerar um link de convite para compartilhar no WhatsApp do grupo, para que os amigos entrem sem eu precisar cadastrá-los um a um.

Cenários de aceitação:
- Dado que sou organizador de um grupo, quando gero um convite, então recebo um link compartilhável. Posso gerar quantos links quiser, e eles não expiram.
- Dado que sou organizador, quando revogo um link, então ele deixa de funcionar; os demais links do grupo continuam válidos.
- Dado um link válido e que não tenho conta, quando abro o link, então sou levado ao cadastro (US1) e, após criar a conta, vejo a página de confirmação de entrada no grupo.
- Dado um link válido e que tenho conta, mas não estou logado, quando abro o link, então faço login e vejo a página de confirmação de entrada no grupo.
- Dado um link válido e que estou logado e não sou membro, quando abro o link, então vejo a página de confirmação de entrada no grupo.
- Dado que estou na página de confirmação, quando confirmo, então entro no grupo com o papel de jogador; quando recuso, não entro no grupo.
- Dado que já sou membro do grupo, quando abro o link novamente, então apenas sou levado ao grupo, sem duplicar minha conta nem meu perfil naquele grupo.
- Dado que o link foi revogado, quando alguém tenta usá-lo, então o acesso é negado e é exibida uma mensagem de link inválido, sugerindo contato com o organizador do grupo.
- Dado que sou um membro que foi removido de um grupo, só poderei voltar caso algum organizador permita. Caso contrário, ao acessar um link válido, o acesso será negado e será exibida uma mensagem sugerindo contato com o organizador do grupo.

### US4 — Ver membros do grupo (P1)
Como membro, quero ver a lista de membros do grupo e o papel de cada um (organizador ou jogador), para saber quem faz parte e quem pode fazer o quê.

Cenários de aceitação:
- Dado que sou membro de um grupo, quando abro a lista de membros, então vejo todos os membros ativos e o papel de cada um.
- Dado que não sou membro de um grupo, então não consigo ver a lista de membros nem qualquer outro dado dele.

### US5 — Gerenciar membros e papéis (P2)
Como organizador, quero adicionar, editar e remover membros, e promover ou rebaixar organizadores, para dividir a gestão e manter o grupo atualizado.

Cenários de aceitação:
- Dado que sou organizador, quando adiciono um membro buscando por e-mail, nome de usuário ou telefone de uma conta existente, então ele é convidado a ser membro do grupo (US3) através de um link. No momento da adição, defino se ele será organizador ou jogador.
- Dado que busco por um e-mail, nome de usuário ou telefone que não corresponde a nenhuma conta, então o app informa que a pessoa não foi encontrada e sugere enviar o link de convite.
- Dado que sou organizador, quando promovo um jogador, então ele passa a ser organizador; quando rebaixo um organizador, então ele passa a ser jogador.
- Dado que sou o único organizador, quando tento me rebaixar ou sair do grupo, então o app exige que eu promova outro organizador antes.
- Dado que sou organizador, quando edito um membro, então posso alterar tudo que se refere à participação dele no grupo e na modalidade (papel, posição, atributos/notas e demais dados da modalidade).
- Dado que sou organizador, então NÃO consigo editar os dados de conta de nenhum membro (nome, e-mail, telefone, nome de usuário e foto).
- Dado que sou jogador, então não consigo editar nenhum outro membro.
- Dado que removo um membro, então ele deixa de ver o grupo, mas o histórico de partidas passadas continua consistente.

### US6 — Sair de um grupo (P2)
Como membro, quero sair de um grupo do qual não participo mais.

Cenários de aceitação:
- Dado que sou membro, quando saio do grupo, então deixo de vê-lo, e o histórico de partidas passadas continua consistente.
- Dado que sou o único organizador, quando tento sair, então o app exige que eu promova outro organizador antes.

### US7 — Editar meus dados de conta (P2)
Como usuário, quero editar meu nome, e-mail, telefone e nome de usuário, para manter meus dados atualizados em todos os grupos.

Cenários de aceitação:
- Dado que estou logado, quando altero meus dados de conta, então a alteração aparece em todos os grupos dos quais participo.
- Dado que tento usar um e-mail, nome de usuário ou telefone já usado por outra conta, então o app impede e indica o campo em conflito.

### US8 — Participar de vários grupos (P2)
Como usuário, quero fazer parte de mais de um grupo (ex.: futsal da firma e futsal da faculdade) e alternar entre eles.

Cenários de aceitação:
- Dado que participo de mais de um grupo, então uso uma única conta (mesmas credenciais) para acessar todos eles.
- Dado que participo de mais de um grupo, então tenho um perfil de membro em cada grupo, com avaliações independentes e isoladas para cada combinação de grupo e modalidade.
- Dado que participo de mais de um grupo, então consigo alternar entre eles a qualquer momento.

### US9 — Configurar a modalidade do grupo (P2)
Como organizador, quero ajustar a configuração da modalidade do meu grupo (ex.: local e horário habituais, atributos, pesos, escala de notas, vagas por partida, número de times), para que o app reflita o jeito que a minha turma joga.

Observação: no MVP, cada grupo tem apenas uma modalidade (futsal). Futuramente, um grupo poderá ter várias, cada uma com sua própria configuração.

Cenários de aceitação:
- Dado que crio um grupo, então a modalidade já começa com a configuração padrão.
- Dado que sou organizador, quando altero a configuração da modalidade, então a mudança vale apenas para o meu grupo.
- Dado que sou jogador, então não consigo alterar a configuração da modalidade, apenas visualizá-la.
- Dado que existem avaliações, quando um atributo é excluído, então as notas desse atributo são excluídas para todos os membros.
- Dado que existem avaliações, quando um novo atributo é adicionado, então todos os membros recebem a nota padrão (60% da escala) nesse atributo e voltam a ser sinalizados como "não avaliados".
- Dado que existem avaliações, quando altero a escala de notas, então as notas existentes são convertidas proporcionalmente para a nova escala (ex.: 60 na escala 0–100 equivale a 3 na escala 0–5). [NEEDS CLARIFICATION: notas aceitam casas decimais? Qual regra de arredondamento?]
- Dado que existem avaliações, quando altero a configuração de outra forma, então as avaliações existentes são mantidas.

### US10 — Excluir uma modalidade do grupo (P2)
Como organizador, quero excluir uma modalidade do grupo, com todas as suas informações e históricos.

Observação: no MVP, cada grupo tem uma única modalidade; esta história prepara o comportamento para grupos com várias modalidades.

Cenários de aceitação:
- Dado que sou organizador, quando solicito a exclusão de uma modalidade, então é criado um pedido de exclusão que exige a confirmação de todos os organizadores do grupo (quem solicitou já conta como confirmado).
- Dado que existe um pedido de exclusão pendente, então todos os organizadores veem um aviso no app para confirmar ou recusar.
- Dado que todos os organizadores confirmaram, então todas as informações e históricos da modalidade são excluídos permanentemente.
- Dado que um organizador recusou, então o pedido de exclusão é cancelado e nada é excluído.
- Dado que a modalidade é a única do grupo, quando tento excluí-la, então o app impede e sugere excluir o grupo (US11).
- Dado que não sou organizador, então não tenho acesso a nenhuma funcionalidade de exclusão de modalidade.
- [NEEDS CLARIFICATION: o pedido de exclusão expira? O grupo segue funcionando normalmente enquanto o pedido está pendente?]

### US11 — Excluir um grupo (P2)
Como organizador, quero excluir um grupo e tudo associado a ele.

Cenários de aceitação:
- Dado que sou organizador, quando solicito a exclusão do grupo, então é criado um pedido de exclusão que exige a confirmação de todos os organizadores (quem solicitou já conta como confirmado).
- Dado que sou o único organizador, quando solicito a exclusão, então basta a minha confirmação.
- Dado que todos os organizadores confirmaram, então todas as informações e históricos do grupo são excluídos permanentemente; as contas dos membros continuam existindo.
- Dado que um organizador recusou, então o pedido de exclusão é cancelado e nada é excluído.
- Dado que o grupo foi excluído, quando alguém abre um link de convite dele, então vê a mensagem de link inválido.
- Dado que não sou organizador, então não tenho acesso a nenhuma funcionalidade de exclusão do grupo.

## Requisitos funcionais

Conta e acesso
- FR-001: O cadastro exige nome, e-mail OU telefone (apenas um dos dois), nome de usuário (opcional), foto (opcional) e senha; e-mail, nome de usuário e telefone são únicos no app. 
- FR-002: O login aceita e-mail ou nome de usuário ou telefone, junto com a senha.
- FR-003: O usuário pode redefinir a senha por meio de um link enviado ao e-mail OU telefone cadastrado.
- FR-004: Somente o próprio usuário edita seus dados de conta (nome, e-mail, telefone, nome de usuário); as alterações refletem em todos os grupos.

Grupos
- FR-005: O sistema permite criar grupos com nome (obrigatório), descrição (opcional) e modalidade (obrigatória).
- FR-006: No MVP, cada grupo tem exatamente uma modalidade, e futsal é a única disponível; o modelo de dados deve suportar várias modalidades por grupo sem alterar o núcleo.
- FR-007: Quem cria o grupo torna-se organizador.
- FR-008: Um grupo tem pelo menos um organizador em todo momento; o último organizador não pode ser rebaixado nem sair sem antes promover outro.
- FR-101: Grupos são privados. Não é possível pesquisar ou descobrir grupos.  
- FR-102: A única maneira de entrar em um grupo é com um convite de um organizador.

Convites e membros
- FR-009: Somente organizadores geram e revogam links de convite; um grupo pode ter vários links ativos, e os links não expiram.
- FR-010: Ao abrir um link válido, a pessoa passa por cadastro ou login, conforme o caso, e depois por uma página de confirmação; ao confirmar, torna-se membro com papel de jogador.
- FR-011: Abrir o link sendo já membro não cria novo vínculo; apenas leva ao grupo.
- FR-012: Link revogado nega o acesso e exibe mensagem de link inválido, orientando a procurar o organizador.
- FR-013: Organizadores podem adicionar membros buscando contas existentes por e-mail, nome de usuário ou telefone, definindo o papel na adição.
- FR-014: Organizadores podem promover jogadores a organizador e rebaixar organizadores a jogador, respeitando o FR-008.
- FR-015: Organizadores podem editar os dados de participação de qualquer membro no grupo e na modalidade, mas não os dados de conta (FR-004). Jogadores não editam outros membros.
- FR-016: Organizadores podem remover membros, e membros podem sair do grupo; em ambos os casos, o histórico de partidas passadas permanece consistente.
- FR-017: Membros veem a lista de membros ativos do grupo e o papel de cada um.
- FR-018: Somente membros podem ver dados do grupo.
- FR-019: Um usuário pode ser membro de vários grupos e alternar entre eles; atributos e avaliações são por membro, em cada combinação de grupo e modalidade, e nunca globais.

Configuração da modalidade
- FR-020: Toda modalidade de um grupo começa com a configuração padrão do sistema, que pode ser personalizada (incluindo local e horário habituais); a configuração de um grupo não afeta outros grupos.
- FR-021: Somente organizadores alteram a configuração da modalidade; demais membros apenas a visualizam.
- FR-022: Excluir um atributo exclui as notas desse atributo para todos os membros; adicionar um atributo atribui a nota padrão (60% da escala) a todos e os sinaliza como "não avaliados"; mudar a escala converte as notas existentes proporcionalmente; as demais alterações preservam as avaliações existentes.

Exclusões
- FR-023: Somente organizadores podem solicitar a exclusão de uma modalidade do grupo ou do próprio grupo.
- FR-024: Toda exclusão de modalidade ou de grupo exige a confirmação de todos os organizadores do grupo; a recusa de qualquer organizador cancela o pedido.
- FR-025: Pedidos de exclusão pendentes ficam visíveis a todos os organizadores dentro do app.
- FR-026: Confirmada a exclusão, todos os dados e históricos da modalidade (ou do grupo) são excluídos permanentemente; contas de usuário não são afetadas.
- FR-027: No MVP, não é possível excluir a única modalidade de um grupo; para isso, exclui-se o grupo.

## Fora de escopo
- Grupos públicos/descobríveis.
- Mais de uma modalidade por grupo, e modalidades diferentes de futsal (a estrutura deve suportar, mas a interface não oferece).
- Login social (Google/Apple) e login sem senha (ex.: código por SMS).
- Verificação do telefone por SMS.
- Chat no grupo.
- Recuperação de modalidades ou grupos excluídos (a exclusão é definitiva).

## Critérios de sucesso
- SC-001: Um organizador cria um grupo e compartilha o convite em menos de 1 minuto.
- SC-002: Um amigo convidado que já tem conta entra no grupo em menos de 1 minuto a partir do clique no link; sem conta, em menos de 2 minutos, incluindo o cadastro.
- SC-003: Um usuário que esqueceu a senha volta a acessar o app sem ajuda do organizador.
- SC-101: Organizadores conseguem criar, editar e excluir grupos (exclusão apenas seguindo a lógica da FR-024).
-SC-102: Organizadores conseguem criar e editar modalidade futsal, incluindo todos os parâmetros (exceto o nome da modalidade) e atributos de jogadores.
- SC-103: Organizadores conseguem criar, editar e excluir membros e seus atributos, sempre respeitando os critérios das FRs 020, 021 e 022.
