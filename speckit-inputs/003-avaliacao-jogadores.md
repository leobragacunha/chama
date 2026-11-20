Feature: Avaliação de atributos dos jogadores

## Contexto
Para dividir times de forma equilibrada, o app precisa saber o nível de cada jogador. No MVP, só jogadores de linha de futsal são avaliados. A lista de atributos vem da configuração da modalidade, não é fixa no sistema. Avaliar amigos é delicado: o processo deve ser simples e não gerar constrangimento.

Atributos propostos para futsal (linha), escala 1 a 5:
- Técnica / controle de bola
- Passe e visão de jogo
- Finalização
- Marcação / defesa
- Velocidade e resistência

[NEEDS CLARIFICATION: confirmar a lista de atributos e a escala; considerar começar com uma nota geral única]

## Histórias de usuário

### US1 — Autoavaliação ao entrar no grupo (P1)
Como jogador novo no grupo, quero me autoavaliar nos atributos, para que o app já consiga me colocar num time equilibrado desde a primeira partida.

Cenários de aceitação:
- Dado que acabei de entrar no grupo, então o app me convida a me autoavaliar (posso pular).
- Dado que pulei, então uso uma nota padrão. [NEEDS CLARIFICATION: média do grupo ou valor médio da escala?]

### US2 — Avaliar colegas (P1)
Como membro, quero dar notas aos atributos dos meus colegas de grupo, para que o nível de cada um reflita a opinião coletiva.

Cenários de aceitação:
- Dado a lista de membros, quando escolho um colega, então vejo os atributos da modalidade e atribuo uma nota a cada um.
- Dado que já avaliei esse colega, quando avalio de novo, então minha avaliação anterior é substituída.
- Dado que estou avaliando, então não consigo ver as notas que outros deram.

### US3 — Avaliação pelo organizador (P2)
Como organizador, quero poder ajustar ou definir as notas de um jogador, para corrigir distorções evidentes. [NEEDS CLARIFICATION: a nota do organizador sobrescreve ou entra com peso maior?]

### US4 — Ver meu perfil (P2)
Como jogador, quero ver um resumo do meu perfil no grupo (ex.: pontos fortes), sem números detalhados. [NEEDS CLARIFICATION: mostrar números, resumo qualitativo ou nada?]

### US5 — Progresso de avaliação do grupo (P3)
Como organizador, quero ver quantos membros já foram avaliados e por quantas pessoas, para saber se o balanceamento é confiável.

## Requisitos funcionais
- FR-001: A lista de atributos, a escala de notas e os pesos vêm da configuração da modalidade.
- FR-002: Apenas membros com posição "linha" são avaliados no MVP.
- FR-003: Um membro pode registrar no máximo uma avaliação vigente por colega e atributo (a mais recente vale).
- FR-004: Avaliações são anônimas: nenhum membro vê quem deu qual nota.
- FR-005: O sistema calcula a **nota efetiva** de cada membro por atributo a partir das avaliações. [NEEDS CLARIFICATION: regra de agregação — média, mediana, média aparada; peso da autoavaliação]
- FR-006: O sistema calcula a **força** do jogador a partir das notas efetivas e dos pesos dos atributos.
- FR-007: Membros sem avaliação recebem uma nota padrão para que o balanceamento funcione.
- FR-008: Avaliações e notas são sempre por grupo; não se transferem entre grupos.

## Fora de escopo
- Avaliação de goleiros.
- Ajuste automático de notas a partir de resultados das partidas (Fase 2).
- Rankings públicos de jogadores.

## Critérios de sucesso
- SC-001: Um membro avalia um colega em menos de 30 segundos.
- SC-002: Após a primeira semana, pelo menos 80% dos membros ativos têm nota efetiva baseada em avaliações de outros (não só autoavaliação).
- SC-003: Nenhum fluxo do app permite descobrir a nota que um membro específico deu a outro.
