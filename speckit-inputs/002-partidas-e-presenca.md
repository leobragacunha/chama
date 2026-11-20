Feature: Partidas e confirmação de presença

## Contexto
O principal atrito hoje é saber quantas e quais pessoas vão ao jogo da semana. A lista vive no WhatsApp, se perde, e as desistências de última hora pegam todo mundo de surpresa. Esta feature substitui a lista do WhatsApp.

## Histórias de usuário

### US1 — Criar partida (P1)
Como organizador, quero criar uma partida com data, horário, local e número de vagas, para que o grupo possa confirmar presença.

Cenários de aceitação:
- Dado um grupo, quando crio uma partida com data/hora futura e vagas, então ela aparece como "aberta" para todos os membros.
- Dado que informo data no passado, então o app impede a criação.
- Dado uma partida já realizada, quando escolho "repetir", então uma nova partida é criada com os mesmos dados uma semana depois. [NEEDS CLARIFICATION: recorrência automática no MVP ou apenas "repetir"?]

### US2 — Confirmar ou recusar presença (P1)
Como jogador, quero responder "vou" ou "não vou" com um toque, para avisar o grupo.

Cenários de aceitação:
- Dado uma partida aberta com vagas disponíveis, quando confirmo, então ocupo uma vaga.
- Dado uma partida aberta sem vagas, quando confirmo, então entro na lista de espera na ordem de chegada.
- Dado que estou confirmado, quando mudo para "não vou", então libero a vaga e o primeiro da lista de espera é promovido automaticamente.
- Dado que a lista foi fechada, então não consigo mais alterar minha resposta pelo fluxo normal. [NEEDS CLARIFICATION: desistência após fechamento deve ser permitida com aviso ao organizador?]

### US3 — Ver quem vai (P1)
Como membro, quero ver em tempo real quem confirmou, quem está na lista de espera, quem não vai e quem ainda não respondeu, para saber se vai dar quórum.

Cenários de aceitação:
- Dado uma partida, então vejo a contagem "X de Y vagas preenchidas" e as listas separadas por status.
- Dado que o número de confirmados está abaixo do mínimo da modalidade, então o app sinaliza que ainda não há quórum.

### US4 — Fechar a lista (P1)
Como organizador, quero fechar a lista de presença, para congelar quem vai jogar e seguir para a divisão dos times.

### US5 — Marcar-se como goleiro (P2)
Como jogador, quero indicar ao confirmar que vou jogar no gol, para que eu não entre no balanceamento de jogadores de linha. [NEEDS CLARIFICATION: goleiro ocupa vaga do total?]

### US6 — Adicionar convidado (P2)
Como membro, quero incluir um convidado que não está no app (só com nome), para levar um amigo ocasional. [NEEDS CLARIFICATION: permitido no MVP? Convidado precisa de nota estimada para o balanceamento?]

### US7 — Status "talvez" (P3)
Como jogador, quero responder "talvez", para ajudar o organizador a prever o quórum sem ocupar vaga.

### US8 — Cancelar partida (P2)
Como organizador, quero cancelar uma partida (ex.: chuva, quadra indisponível), e todos devem ver que foi cancelada.

## Requisitos funcionais
- FR-001: Apenas organizadores criam, editam, fecham e cancelam partidas.
- FR-002: Partida tem data/hora, local, número de vagas e status (aberta, lista fechada, times definidos, realizada, cancelada).
- FR-003: Cada membro tem no máximo uma resposta por partida, alterável enquanto a lista estiver aberta.
- FR-004: Confirmações além do número de vagas vão para lista de espera, ordenada pelo horário da confirmação.
- FR-005: Quando uma vaga é liberada, o primeiro da lista de espera é promovido automaticamente.
- FR-006: O sistema exibe a situação do quórum com base no mínimo definido na configuração da modalidade.
- FR-007: Histórico de partidas passadas fica disponível para os membros.

## Fora de escopo
- Pagamento e rateio da quadra.
- Notificações push (desejável, mas pode ficar para a Fase 2). [NEEDS CLARIFICATION]
- Registro de placar.

## Critérios de sucesso
- SC-001: Um jogador confirma presença em até 2 toques a partir da abertura do app.
- SC-002: Em 100% dos casos de desistência, a vaga é repassada ao próximo da lista de espera sem intervenção do organizador.
- SC-003: O organizador consegue saber, a qualquer momento, exatamente quem vai jogar.
