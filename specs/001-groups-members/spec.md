# Feature Specification: Grupos e membros

**Feature Branch**: `001-groups-members`

**Created**: 2026-11-22

**Status**: Draft

**Input**: User description: conteúdo de `speckit-inputs/001-grupos-e-membros.md` — conta do usuário, criação e gestão de grupos, convites, membros e papéis, configuração da modalidade do grupo e exclusões.

## Clarifications

### Session 2026-11-22

- Q: O usuário pode excluir a própria conta no MVP? → A: Sim, pelo app; dados pessoais são apagados, o histórico de partidas mostra "usuário removido", e o único organizador de um grupo precisa promover outro antes.
- Q: Membro removido ou que saiu recupera notas e dados ao voltar? → A: Sim; o perfil fica guardado como inativo e é restaurado (notas e dados da modalidade) ao voltar, com papel de jogador.
- Q: Membro que saiu por conta própria pode voltar por link de convite comum? → A: Sim; o bloqueio a links vale só para quem foi removido.
- Q: Quais são os valores da configuração padrão de futsal? → A: Escala 0–100 (nota padrão 60); 6 atributos de linha com peso 1 (técnica, passe, finalização, defesa, físico, garra); 3 times de 4 jogadores de linha (12 vagas); até 2 goleiros, fora do balanceamento.
- Q: Um organizador pode remover outro organizador diretamente? → A: Sim, respeitando a regra de pelo menos um organizador no grupo.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Criar conta e acessar o app (Priority: P1)

Uma pessoa convidada para um grupo (ou que quer criar um) cria sua conta e entra no app. A conta é única e vale para todos os grupos de que ela participar.

**Why this priority**: Sem conta não existe membro, grupo nem convite. É pré-requisito de todas as outras histórias.

**Independent Test**: Criar uma conta, sair, entrar novamente com cada identificador aceito e recuperar a senha. Entrega valor por si só como porta de entrada do app.

**Acceptance Scenarios**:

1. **Given** que não tenho conta, **When** me cadastro informando nome, e-mail e senha — e, opcionalmente, nome de usuário e foto —, **Then** minha conta é criada.
2. **Given** que tento me cadastrar sem e-mail, **When** envio o cadastro, **Then** o app impede e indica o campo obrigatório.
3. **Given** que tento me cadastrar com e-mail ou nome de usuário já usado por outra conta, **When** envio o cadastro, **Then** o app impede e indica o campo em conflito.
4. **Given** que tenho conta, **When** informo e-mail ou nome de usuário junto com a senha correta, **Then** entro no app.
5. **Given** que informo credenciais incorretas, **When** tento entrar, **Then** o acesso é negado com uma mensagem genérica, sem revelar qual dado está errado.
6. **Given** que esqueci minha senha, **When** solicito a recuperação, **Then** recebo por e-mail um link para redefinir a senha e, após redefinir, consigo entrar com a nova senha.

---

### User Story 2 - Criar um grupo (Priority: P1)

Um usuário logado cria um grupo com nome, descrição opcional e uma modalidade, e torna-se o organizador.

**Why this priority**: O grupo é o espaço onde todas as demais funcionalidades (partidas, presença, avaliações, times) acontecem.

**Independent Test**: Com uma conta, criar um grupo e verificar que ele existe, tem futsal como modalidade com a configuração padrão e que o criador é organizador.

**Acceptance Scenarios**:

1. **Given** que estou logado, **When** crio um grupo informando nome e modalidade, **Then** o grupo é criado com a configuração padrão da modalidade (para futsal: escala 0–100, 6 atributos de peso 1, 3 times de 4, 12 vagas, até 2 goleiros) e eu me torno seu organizador.
2. **Given** que estou criando um grupo, **When** escolho a modalidade, **Then** futsal é a única opção disponível e só é possível escolher uma.
3. **Given** que tento criar um grupo sem nome, **When** envio, **Then** o app impede e indica o campo obrigatório.
4. **Given** que tento criar um grupo sem modalidade, **When** envio, **Then** o app impede e indica o campo obrigatório.

---

### User Story 3 - Convidar amigos por link (Priority: P1)

O organizador gera links de convite para compartilhar (ex.: no WhatsApp do grupo) e os amigos entram no grupo sem cadastro manual um a um.

**Why this priority**: É o principal meio de trazer pessoas para o grupo, e a única forma de entrada para quem ainda não tem conta.

**Independent Test**: Gerar um link, abri-lo com (a) uma pessoa sem conta, (b) uma pessoa com conta deslogada, (c) uma pessoa logada não membro e (d) um membro; revogar o link e abri-lo de novo.

**Acceptance Scenarios**:

1. **Given** que sou organizador, **When** gero um convite, **Then** recebo um link compartilhável; posso gerar quantos links quiser, e eles não expiram.
2. **Given** que sou organizador, **When** revogo um link, **Then** ele deixa de funcionar e os demais links do grupo continuam válidos.
3. **Given** um link válido e que não tenho conta, **When** abro o link, **Then** sou levado ao cadastro e, após criar a conta, vejo a página de confirmação de entrada no grupo.
4. **Given** um link válido e que tenho conta mas não estou logado, **When** abro o link, **Then** faço login e vejo a página de confirmação de entrada no grupo.
5. **Given** um link válido e que estou logado e não sou membro, **When** abro o link, **Then** vejo a página de confirmação de entrada no grupo.
6. **Given** que estou na página de confirmação, **When** confirmo, **Then** entro no grupo com o papel de jogador; **When** recuso, **Then** não entro no grupo.
7. **Given** que já sou membro, **When** abro o link novamente, **Then** sou apenas levado ao grupo, sem duplicar conta nem perfil.
8. **Given** um link revogado, **When** alguém tenta usá-lo, **Then** o acesso é negado com mensagem de link inválido, sugerindo contato com o organizador.
9. **Given** que fui removido do grupo, **When** abro um link válido do grupo, **Then** o acesso é negado com mensagem sugerindo contato com o organizador; só volto se um organizador me convidar diretamente (User Story 5).

---

### User Story 4 - Ver membros do grupo (Priority: P1)

Um membro vê a lista de membros do grupo e o papel de cada um.

**Why this priority**: Saber quem faz parte e quem é organizador é a base de confiança do grupo e de todas as decisões de permissão.

**Independent Test**: Com um grupo de vários membros, abrir a lista como membro e tentar acessá-la como não membro.

**Acceptance Scenarios**:

1. **Given** que sou membro, **When** abro a lista de membros, **Then** vejo todos os membros ativos e o papel de cada um (organizador ou jogador).
2. **Given** que não sou membro, **When** tento acessar o grupo, **Then** não vejo a lista de membros nem qualquer outro dado do grupo.

---

### User Story 5 - Gerenciar membros e papéis (Priority: P2)

O organizador convida contas existentes diretamente, edita a participação dos membros, remove membros e promove ou rebaixa organizadores.

**Why this priority**: Divide a gestão e mantém o grupo atualizado, mas o grupo já funciona com convites por link e um organizador.

**Independent Test**: Como organizador, convidar diretamente uma conta existente como organizador, rebaixá-la, editar sua participação, removê-la e verificar que jogadores não conseguem fazer nada disso.

**Acceptance Scenarios**:

1. **Given** que sou organizador, **When** busco uma conta existente por e-mail ou nome de usuário e a convido, definindo se será organizador ou jogador, **Then** a pessoa recebe um convite para o grupo e, ao aceitar, entra com o papel definido.
2. **Given** que busco um e-mail ou nome de usuário sem conta correspondente, **When** a busca termina, **Then** o app informa que a pessoa não foi encontrada e sugere enviar um link de convite.
3. **Given** que sou organizador, **When** promovo um jogador, **Then** ele passa a ser organizador; **When** rebaixo um organizador, **Then** ele passa a ser jogador.
4. **Given** que sou o único organizador, **When** tento me rebaixar, **Then** o app exige que eu promova outro organizador antes.
5. **Given** que sou organizador, **When** edito um membro, **Then** posso alterar tudo que se refere à participação dele no grupo e na modalidade (papel, posição, atributos/notas e demais dados da modalidade).
6. **Given** que sou organizador, **When** edito um membro, **Then** não consigo alterar os dados de conta dele (nome, e-mail, nome de usuário, foto).
7. **Given** que sou jogador, **When** acesso outro membro, **Then** não consigo editá-lo.
8. **Given** que removo um membro, **When** a remoção é concluída, **Then** ele deixa de ver o grupo e o histórico de partidas passadas continua consistente.
9. **Given** que sou organizador e há outro organizador no grupo, **When** removo esse outro organizador, **Then** ele é removido diretamente, sem precisar ser rebaixado antes.

---

### User Story 6 - Sair de um grupo (Priority: P2)

Um membro sai de um grupo do qual não participa mais.

**Why this priority**: Necessário para manter os grupos limpos, mas não bloqueia o uso inicial.

**Independent Test**: Sair de um grupo como jogador e tentar sair como único organizador.

**Acceptance Scenarios**:

1. **Given** que sou membro, **When** saio do grupo, **Then** deixo de vê-lo e o histórico de partidas passadas continua consistente.
2. **Given** que sou o único organizador, **When** tento sair, **Then** o app exige que eu promova outro organizador antes.
3. **Given** que saí do grupo por conta própria, **When** abro um link de convite válido, **Then** vejo a página de confirmação e, ao confirmar, volto ao grupo com meu perfil restaurado.

---

### User Story 7 - Editar meus dados de conta (Priority: P2)

O usuário edita os próprios dados de conta, e a alteração vale em todos os seus grupos.

**Why this priority**: Importante para manter contatos corretos, mas não impede o uso do app.

**Independent Test**: Alterar nome e foto e verificar a mudança na lista de membros de dois grupos diferentes.

**Acceptance Scenarios**:

1. **Given** que estou logado, **When** altero meu nome, e-mail, nome de usuário ou foto, **Then** a alteração aparece em todos os grupos de que participo.
2. **Given** que tento usar um e-mail ou nome de usuário já usado por outra conta, **When** salvo, **Then** o app impede e indica o campo em conflito.
3. **Given** que estou logado e não sou o único organizador de nenhum grupo, **When** excluo minha conta e confirmo, **Then** meus dados pessoais são apagados, deixo de participar de todos os grupos e, no histórico de partidas, apareço como "usuário removido".
4. **Given** que sou o único organizador de algum grupo, **When** tento excluir minha conta, **Then** o app impede e indica em quais grupos preciso promover outro organizador antes.

---

### User Story 8 - Participar de vários grupos (Priority: P2)

Um usuário participa de mais de um grupo (ex.: futsal da firma e da faculdade) e alterna entre eles.

**Why this priority**: Comum na prática, mas a validação inicial pode ocorrer com um grupo principal.

**Independent Test**: Com uma conta membro de dois grupos, alternar entre eles e verificar que as notas de um não aparecem no outro.

**Acceptance Scenarios**:

1. **Given** que participo de mais de um grupo, **When** acesso o app, **Then** uso uma única conta para todos eles.
2. **Given** que participo de mais de um grupo, **When** vejo meu perfil em cada um, **Then** tenho um perfil de membro por grupo, com avaliações isoladas por combinação de grupo e modalidade.
3. **Given** que participo de mais de um grupo, **When** quero trocar de grupo, **Then** consigo alternar a qualquer momento.

---

### User Story 9 - Configurar a modalidade do grupo (Priority: P2)

O organizador ajusta a configuração da modalidade do grupo (local e horário habituais, atributos, pesos, escala de notas, vagas por partida, número de times e máximo de goleiros — os parâmetros listados no FR-025a), partindo da configuração padrão.

**Why this priority**: Permite que o app reflita o jeito de cada turma jogar; o grupo já funciona com a configuração padrão.

**Independent Test**: Alterar parâmetros, adicionar e excluir atributos e trocar a escala num grupo com avaliações, verificando o efeito nas notas e que outro grupo não é afetado.

**Acceptance Scenarios**:

1. **Given** que crio um grupo, **When** ele é criado, **Then** a modalidade começa com a configuração padrão.
2. **Given** que sou organizador, **When** altero a configuração, **Then** a mudança vale apenas para o meu grupo.
3. **Given** que sou jogador, **When** abro a configuração, **Then** consigo apenas visualizá-la.
4. **Given** que existem avaliações, **When** um atributo é excluído, **Then** as notas desse atributo são excluídas para todos os membros.
5. **Given** que existem avaliações, **When** um atributo é adicionado, **Then** todos os membros recebem a nota padrão (60% da escala) nele e voltam a ser sinalizados como "não avaliados".
6. **Given** que existem avaliações, **When** altero a escala de notas, **Then** as notas existentes são convertidas proporcionalmente e arredondadas para o número inteiro mais próximo (ex.: 60 na escala 0–100 equivale a 3 na escala 0–5; 70 equivale a 4).
7. **Given** que existem avaliações, **When** altero a configuração de outra forma, **Then** as avaliações existentes são mantidas.

---

### User Story 10 - Excluir uma modalidade do grupo (Priority: P2)

O organizador solicita a exclusão de uma modalidade, que só acontece com a confirmação de todos os organizadores. No MVP, com uma única modalidade por grupo, a exclusão é bloqueada; a história prepara o comportamento para grupos com várias modalidades.

**Why this priority**: Prepara a escala para múltiplas modalidades; no MVP, só o bloqueio é exercitado.

**Independent Test**: Tentar excluir a única modalidade (deve ser bloqueado); em ambiente com duas modalidades, testar confirmação, recusa e exclusão.

**Acceptance Scenarios**:

1. **Given** que sou organizador, **When** solicito a exclusão de uma modalidade, **Then** é criado um pedido de exclusão que exige a confirmação de todos os organizadores (quem solicitou já conta como confirmado).
2. **Given** um pedido pendente, **When** qualquer organizador abre o app, **Then** vê um aviso para confirmar ou recusar.
3. **Given** que todos os organizadores confirmaram, **When** a última confirmação ocorre, **Then** todas as informações e históricos da modalidade são excluídos permanentemente.
4. **Given** que um organizador recusou, **When** a recusa é registrada, **Then** o pedido é cancelado e nada é excluído.
5. **Given** que a modalidade é a única do grupo, **When** tento excluí-la, **Then** o app impede e sugere excluir o grupo.
6. **Given** que não sou organizador, **When** acesso o grupo, **Then** não tenho acesso a nenhuma funcionalidade de exclusão de modalidade.

---

### User Story 11 - Excluir um grupo (Priority: P2)

O organizador solicita a exclusão do grupo e de tudo associado a ele, com confirmação de todos os organizadores.

**Why this priority**: Necessário para encerrar grupos, mas não bloqueia o uso inicial.

**Independent Test**: Com dois organizadores, solicitar a exclusão, recusar com o segundo (nada muda); solicitar de novo e confirmar (grupo some, contas permanecem, links passam a ser inválidos).

**Acceptance Scenarios**:

1. **Given** que sou organizador, **When** solicito a exclusão do grupo, **Then** é criado um pedido que exige a confirmação de todos os organizadores (quem solicitou já conta como confirmado).
2. **Given** que sou o único organizador, **When** solicito a exclusão, **Then** basta a minha confirmação.
3. **Given** que todos confirmaram, **When** a última confirmação ocorre, **Then** todas as informações e históricos do grupo são excluídos permanentemente, e as contas dos membros continuam existindo.
4. **Given** que um organizador recusou, **When** a recusa é registrada, **Then** o pedido é cancelado e nada é excluído.
5. **Given** que o grupo foi excluído, **When** alguém abre um link de convite dele, **Then** vê a mensagem de link inválido.
6. **Given** que não sou organizador, **When** acesso o grupo, **Then** não tenho acesso a nenhuma funcionalidade de exclusão do grupo.

---

### Edge Cases

- O único organizador tenta se rebaixar, sair ou ser removido: bloqueado até promover outro organizador.
- Um organizador é rebaixado ou removido enquanto há um pedido de exclusão pendente: a confirmação dele deixa de ser necessária; a exclusão considera os organizadores atuais no momento da última confirmação.
- Um jogador é promovido a organizador enquanto há um pedido de exclusão pendente: passa a ser obrigatório também confirmar.
- Uma pessoa abre o link de convite já logada com outra conta: a confirmação mostra com qual conta ela entrará, permitindo trocar de conta antes de confirmar.
- Convite direto enviado a uma conta que já é membro: o app informa que a pessoa já faz parte do grupo.
- Membro removido tenta usar um link válido: acesso negado até que um organizador o convide diretamente. Quem saiu por conta própria não sofre esse bloqueio.
- Grupo excluído com links de convite já compartilhados: todos passam a exibir a mensagem de link inválido.
- Atributo excluído e depois recriado com o mesmo nome: é tratado como atributo novo (nota padrão para todos e sinalização "não avaliado").
- Exclusão de membro ou do grupo enquanto há partidas futuras agendadas: [tratado na feature 002 — partidas]; nesta feature, o histórico passado permanece consistente.
- Configuração da modalidade alterada enquanto um membro está inativo (ex.: atributo adicionado, escala trocada): as mesmas regras (FR-027 a FR-030) valem para perfis inativos, para que fiquem coerentes ao serem reativados.
- Usuário que excluiu a conta tenta se cadastrar de novo com o mesmo e-mail: é tratado como conta nova, sem vínculo com grupos ou histórico anteriores.
- Duas pessoas tentam se cadastrar com o mesmo identificador ao mesmo tempo: apenas uma conta é criada; a outra recebe a indicação de conflito.

## Requirements *(mandatory)*

### Functional Requirements

**Conta e acesso**

- **FR-001**: O sistema MUST permitir o cadastro com nome, e-mail (obrigatório), senha e, opcionalmente, nome de usuário e foto.
- **FR-002**: O sistema MUST garantir que e-mail e nome de usuário sejam únicos entre todas as contas.
- **FR-003**: O sistema MUST permitir login com e-mail ou nome de usuário, junto com a senha.
- **FR-004**: O sistema MUST negar login com credenciais inválidas usando mensagem genérica, sem indicar qual dado está incorreto.
- **FR-005**: O sistema MUST permitir a redefinição de senha por meio de um link enviado ao e-mail cadastrado.
- **FR-006**: Somente o próprio usuário MUST poder editar seus dados de conta (nome, e-mail, nome de usuário, foto); as alterações MUST refletir em todos os grupos de que participa.
- **FR-036**: O usuário MUST poder excluir a própria conta pelo app, após confirmação; os dados pessoais MUST ser apagados, as participações em grupos encerradas e o histórico de partidas MUST exibi-lo como "usuário removido". A exclusão MUST ser bloqueada enquanto ele for o único organizador de algum grupo.

**Grupos**

- **FR-007**: O sistema MUST permitir criar grupos com nome (obrigatório), descrição (opcional) e modalidade (obrigatória).
- **FR-008**: No MVP, cada grupo MUST ter exatamente uma modalidade, e futsal MUST ser a única disponível; a estrutura MUST suportar várias modalidades por grupo no futuro sem alterar o núcleo.
- **FR-009**: Quem cria o grupo MUST tornar-se organizador.
- **FR-010**: Todo grupo MUST ter pelo menos um organizador em todo momento; o último organizador MUST NOT poder ser rebaixado, sair ou ser removido sem antes promover outro.
- **FR-011**: Grupos MUST ser privados: não podem ser pesquisados nem descobertos por quem não é membro.
- **FR-012**: A entrada em um grupo MUST ocorrer somente por convite de um organizador (link de convite ou convite direto).

**Convites e membros**

- **FR-013**: Somente organizadores MUST poder gerar e revogar links de convite; um grupo pode ter vários links ativos, e os links não expiram.
- **FR-014**: Ao abrir um link válido, a pessoa MUST passar por cadastro ou login, conforme o caso, e depois por uma página de confirmação; ao confirmar, MUST tornar-se membro com papel de jogador.
- **FR-015**: Abrir um link sendo já membro MUST NOT criar novo vínculo; apenas leva ao grupo.
- **FR-016**: Link revogado, ou de grupo excluído, MUST negar o acesso e exibir mensagem de link inválido, orientando a procurar o organizador.
- **FR-017**: Organizadores MUST poder convidar diretamente contas existentes, buscando-as por e-mail ou nome de usuário, e definindo o papel (organizador ou jogador) no convite; a pessoa entra no grupo ao aceitar.
- **FR-018**: Membros removidos MUST NOT conseguir voltar ao grupo por links de convite; só voltam por convite direto de um organizador. Membros que saíram por conta própria MUST poder voltar por qualquer link válido.
- **FR-019**: Organizadores MUST poder promover jogadores a organizador e rebaixar organizadores a jogador, respeitando o FR-010.
- **FR-020**: Organizadores MUST poder editar os dados de participação de qualquer membro no grupo e na modalidade (papel, posição, atributos/notas e demais dados da modalidade), mas MUST NOT poder editar dados de conta (FR-006). Jogadores MUST NOT editar outros membros.
- **FR-021**: Organizadores MUST poder remover qualquer membro, inclusive outros organizadores (diretamente, sem rebaixar antes, respeitando o FR-010), e membros MUST poder sair do grupo; em ambos os casos, o histórico de partidas passadas MUST permanecer consistente.
- **FR-037**: Ao sair ou ser removido, o perfil de membro MUST ser mantido como inativo (invisível na lista de membros ativos); ao voltar ao grupo, o perfil MUST ser reativado com as notas e os dados da modalidade preservados e o papel de jogador, salvo se o convite direto definir outro papel.
- **FR-022**: Membros MUST ver a lista de membros ativos do grupo e o papel de cada um.
- **FR-023**: Somente membros MUST poder ver dados do grupo. Única exceção (constituição, princípio V): quem possui um convite válido (link não revogado ou convite direto pendente) MUST ver apenas o nome do grupo na página de confirmação ou na lista de convites pendentes; nenhum outro dado é exibido antes da entrada.
- **FR-024**: Um usuário MUST poder ser membro de vários grupos e alternar entre eles; atributos e avaliações MUST ser isolados por membro, em cada combinação de grupo e modalidade, e nunca globais.

**Configuração da modalidade**

- **FR-025**: Toda modalidade de um grupo MUST começar com a configuração padrão do sistema, que pode ser personalizada (incluindo local e horário habituais, atributos, pesos, escala de notas, vagas por partida e número de times); a configuração de um grupo MUST NOT afetar outros grupos.
- **FR-025a**: A configuração padrão de futsal MUST ser: escala de notas 0–100 com nota padrão 60; atributos de linha técnica, passe, finalização, defesa, físico e garra, todos com peso 1; 3 times de 4 jogadores de linha (12 vagas por partida); até 2 goleiros por partida, fora do balanceamento. Esses valores MUST ser dados de configuração, nunca regras fixas no sistema.
- **FR-026**: Somente organizadores MUST poder alterar a configuração da modalidade; os demais membros apenas a visualizam. O nome da modalidade não é editável.
- **FR-027**: Excluir um atributo MUST excluir as notas desse atributo para todos os membros.
- **FR-028**: Adicionar um atributo MUST atribuir a nota padrão (60% da escala) a todos os membros e sinalizá-los como "não avaliados".
- **FR-029**: Mudar a escala de notas MUST converter as notas existentes proporcionalmente para a nova escala, arredondando para o número inteiro mais próximo.
- **FR-029a**: Notas MUST ser sempre números inteiros dentro da escala configurada.
- **FR-030**: As demais alterações de configuração MUST preservar as avaliações existentes.

**Exclusões**

- **FR-031**: Somente organizadores MUST poder solicitar a exclusão de uma modalidade do grupo ou do próprio grupo.
- **FR-032**: Toda exclusão de modalidade ou de grupo MUST exigir a confirmação de todos os organizadores atuais do grupo; quem solicitou conta como confirmado; a recusa de qualquer organizador MUST cancelar o pedido.
- **FR-033**: Pedidos de exclusão pendentes MUST ficar visíveis a todos os organizadores dentro do app.
- **FR-034**: Confirmada a exclusão, todos os dados e históricos da modalidade (ou do grupo) MUST ser excluídos permanentemente; contas de usuário MUST NOT ser afetadas.
- **FR-035**: No MVP, o sistema MUST impedir a exclusão da única modalidade de um grupo e sugerir a exclusão do grupo.

### Key Entities *(include if feature involves data)*

- **Conta (Usuário)**: pessoa com acesso ao app. Nome, e-mail, nome de usuário (opcional), foto (opcional), senha. Identificadores únicos. Editável apenas pelo próprio usuário. Pode ser membro de vários grupos.
- **Grupo**: conjunto privado de pessoas que jogam juntas. Nome, descrição (opcional). No MVP, possui exatamente uma Modalidade do grupo.
- **Modalidade do grupo**: vínculo entre um grupo e uma modalidade (no MVP, futsal), com a configuração própria do grupo: local e horário habituais, atributos, pesos, escala de notas, vagas por partida, número de times e máximo de goleiros (FR-025a). Nasce da configuração padrão do sistema.
- **Configuração padrão da modalidade**: valores iniciais definidos pelo sistema para cada modalidade (para futsal, ver FR-025a); não é alterada pelos grupos.
- **Membro**: vínculo Conta ↔ Grupo. Papel (organizador ou jogador), situação (ativo; inativo por remoção ou saída — perfil preservado e reativável). Possui dados de participação por modalidade do grupo (posição, notas por atributo, sinalização "não avaliado").
- **Link de convite**: link compartilhável de um grupo, gerado por um organizador; ativo ou revogado; não expira.
- **Convite direto**: convite de um organizador para uma conta específica, com papel definido; pendente, aceito ou recusado.
- **Pedido de exclusão**: solicitação de exclusão de uma modalidade do grupo ou do grupo; registra quem solicitou e a resposta de cada organizador; pendente, concluído ou cancelado.
- **Histórico de alterações de notas**: registro de cada criação ou mudança de nota — membro, atributo, valor anterior, valor novo, quem alterou (organizador ou sistema), quando e motivo (edição manual, atributo adicionado, mudança de escala). Somente leitura; exigido pela constituição (princípio V).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um organizador cria um grupo e compartilha um link de convite em menos de 1 minuto.
- **SC-002**: Um convidado que já tem conta entra no grupo em menos de 1 minuto a partir do clique no link; sem conta, em menos de 2 minutos, incluindo o cadastro.
- **SC-003**: 100% dos usuários que solicitam a recuperação de senha conseguem voltar a acessar o app sem ajuda de um organizador.
- **SC-004**: Organizadores concluem criação, edição e exclusão de grupos (respeitando a confirmação de todos os organizadores) na primeira tentativa, sem ajuda, em pelo menos 90% dos casos.
- **SC-005**: Organizadores ajustam todos os parâmetros configuráveis da modalidade futsal do grupo (exceto o nome) e os atributos dos jogadores em menos de 5 minutos na primeira configuração.
- **SC-006**: Organizadores convidam, editam e removem membros e seus atributos sem ajuda em pelo menos 90% das tentativas, sempre respeitando as regras de configuração (FR-025 a FR-030).
- **SC-007**: Em 100% dos casos, nenhum dado de um grupo é exibido a quem não é membro dele.

## Assumptions

- **Conversão de escala**: "proporcional" significa manter a mesma fração do valor máximo da escala (ex.: 60/100 → 3/5), de forma consistente com a nota padrão de 60% do máximo. O resultado é arredondado para o inteiro mais próximo; empates (x,5) arredondam para cima. A nota padrão também é arredondada (ex.: 60% de 5 = 3).
- **Custo zero no MVP**: funcionalidades que dependam de serviço pago não são implementadas agora; ficam registradas na seção Backlog abaixo.
- **Pedido de exclusão**: não expira; o grupo segue funcionando normalmente enquanto o pedido está pendente; quem solicitou pode cancelar o pedido a qualquer momento antes da conclusão.
- **Organizadores considerados na exclusão**: valem os organizadores atuais no momento da última confirmação (promovidos depois do pedido também precisam confirmar; rebaixados ou removidos deixam de contar).
- **Convite direto**: aparece para a pessoa convidada dentro do app; notificações push ficam fora do MVP.
- **Reentrada de membro removido**: o bloqueio a links é desfeito quando a pessoa aceita um convite direto.
- **Modalidades disponíveis**: o sistema mantém o catálogo de modalidades e suas configurações padrão; organizadores escolhem e personalizam, mas não criam novas modalidades no MVP.
- **Histórico consistente**: partidas passadas continuam mostrando os participantes, mesmo que tenham saído ou sido removidos.
- **Mensagens de login**: credenciais inválidas recebem mensagem genérica por segurança.
- **Fora de escopo**: grupos públicos/descobríveis; mais de uma modalidade por grupo e modalidades diferentes de futsal (a estrutura suporta, a interface não oferece); login social e login sem senha; telefone na conta (ver Backlog); chat no grupo; recuperação de modalidades ou grupos excluídos.
- **Dependências**: features 002 (partidas e presença), 003 (avaliação de jogadores) e 004 (divisão de times) dependem desta; o uso das notas e da configuração nessas features será especificado nelas.
- **Solicitação de revisão de notas** (constituição, princípio V: "qualquer membro pode solicitar a um organizador a revisão de notas"): não faz parte desta feature; DEVE ser especificada na feature 003 (avaliação de jogadores).

## Backlog (implementação futura)

Itens retirados do MVP, a implementar quando houver orçamento ou necessidade. A estrutura deve permitir adicioná-los sem retrabalho no núcleo.

- **BL-001 — Telefone na conta**: telefone como dado opcional do cadastro, único entre contas, editável apenas pelo próprio usuário; usado para login (telefone + senha) e para busca de contas no convite direto. Motivo do adiamento: cadastro e login por telefone normalmente exigem verificação por SMS, que tem custo.
- **BL-002 — Recuperação de senha por WhatsApp**: para contas com telefone, enviar por WhatsApp o mesmo link de redefinição enviado por e-mail. Depende do BL-001. Motivo do adiamento: envio de mensagens por WhatsApp tem custo por mensagem.
- **BL-003 — Verificação de telefone por SMS**: confirmar a posse do telefone no cadastro. Depende do BL-001. Motivo do adiamento: custo de SMS.
- **BL-007 — Requisitos mínimos de senha**: definir regras próprias de senha (tamanho mínimo, complexidade, mensagens de força). No MVP vale apenas o mínimo exigido pelo provedor de autenticação. Motivo do adiamento: decisão de produto em aberto.
- **BL-008 — Proteção contra força bruta por conta**: limitar tentativas de login por conta (não só por IP), com espera progressiva ou CAPTCHA. Motivo do adiamento: o provedor só limita por IP, e a proteção por conta está fora do escopo do MVP (spike-notes da T001).

## Constitution Alignment

- **Princípio II (núcleo agnóstico, configurável por grupo)**: conforme. Todo parâmetro de modalidade (atributos, pesos, escala, vagas, número de times, local/horário) é configuração do grupo derivada de um padrão do sistema; nada é regra fixa de futsal. A estrutura suporta várias modalidades por grupo (FR-008).
- **Princípio III (algoritmo de divisão)**: não aplicável diretamente; esta feature não toca na divisão de times, apenas fornece a configuração que ela consumirá.
- **Princípio V (avaliações transparentes e auditáveis)**: conforme. Apenas organizadores editam notas (FR-020); dados do grupo são invisíveis a não membros, exceto o nome do grupo para quem tem convite válido (FR-023, conforme a v2.4.0 da constituição); toda alteração de nota é registrada (Histórico de alterações de notas).
- **Restrição de permissões mínimas**: conforme. Apenas organizadores convidam, configuram a modalidade e solicitam exclusões (FR-013, FR-026, FR-031).
