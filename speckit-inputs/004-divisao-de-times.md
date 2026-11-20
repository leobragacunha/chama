Feature: Divisão equilibrada de times

## Contexto
É a funcionalidade que diferencia o app. Com a lista de presença fechada e as notas dos jogadores, o organizador gera times equilibrados com um toque, em vez de "par ou ímpar" ou capitães escolhendo. O resultado precisa ser percebido como justo e ser explicável ao grupo.

No MVP: futsal, 4 jogadores de linha por time em quadra (o goleiro fica fora do balanceamento).

## Histórias de usuário

### US1 — Gerar times equilibrados (P1)
Como organizador, com a lista fechada, quero gerar automaticamente os times, para que as partidas sejam disputadas.

Cenários de aceitação:
- Dado 8 jogadores de linha confirmados e 2 times, quando gero, então recebo 2 times de 4 com forças totais o mais próximas possível.
- Dado 12 jogadores e 3 times, então recebo 3 times de 4 equilibrados.
- Dado 13 jogadores e 3 times, então os tamanhos dos times diferem em no máximo 1 jogador e a distribuição continua equilibrada. [NEEDS CLARIFICATION: o jogador excedente vira reserva ou entra num time?]
- Dado menos jogadores que o necessário para 2 times, então o app avisa e não gera.

### US2 — Equilíbrio por atributo (P1)
Como organizador, quero que os times não fiquem equilibrados só na soma, mas também nos atributos, para evitar um time com todos os bons defensores e outro com todos os atacantes.

Cenários de aceitação:
- Dado jogadores com perfis distintos, quando gero os times, então, além da força total, a distribuição de cada atributo entre os times também é equilibrada (dentro de uma tolerância).

### US3 — Ver o porquê do equilíbrio (P1)
Como membro, quero ver a força de cada time e a diferença entre eles, para confiar que a divisão foi justa.

Cenários de aceitação:
- Dado uma divisão gerada, então vejo a força total de cada time e um indicador de equilíbrio (ex.: "diferença de 2%").
- Não são exibidas as notas individuais dos jogadores (respeitando a privacidade das avaliações).

### US4 — Sortear de novo (P1)
Como organizador, quero gerar outra divisão igualmente equilibrada, mas diferente, se o grupo não gostar da primeira.

Cenários de aceitação:
- Dado uma divisão, quando peço "sortear de novo", então recebo uma nova combinação de equilíbrio comparável.
- Dado a mesma lista e a mesma semente, então o resultado é sempre o mesmo (reprodutível).

### US5 — Ajuste manual (P2)
Como organizador, quero trocar jogadores entre times manualmente e ver em tempo real como o equilíbrio muda.

### US6 — Oficializar e compartilhar (P1)
Como organizador, quero marcar uma divisão como oficial e compartilhar os times (ex.: texto para o WhatsApp), para que todos saibam onde vão jogar.

### US7 — Goleiros (P2)
Como organizador, quero que os jogadores marcados como goleiro sejam distribuídos um por time, sem entrar no cálculo de equilíbrio. [NEEDS CLARIFICATION: incluir no MVP?]

## Requisitos funcionais
- FR-001: Só organizadores geram, ajustam e oficializam divisões.
- FR-002: A divisão usa apenas os jogadores de linha confirmados na lista fechada.
- FR-003: O organizador escolhe o número de times; o tamanho padrão vem da configuração da modalidade.
- FR-004: O algoritmo minimiza a diferença de força total entre os times e, de forma secundária, a diferença em cada atributo.
- FR-005: O algoritmo é determinístico dado uma semente; "sortear de novo" usa uma semente nova.
- FR-006: O algoritmo deve rodar de forma rápida para até 30 jogadores (resposta percebida como instantânea).
- FR-007: Cada divisão gerada registra semente, métrica de equilíbrio, autor e se houve ajuste manual.
- FR-008: Uma partida pode ter várias divisões, mas apenas uma oficial.
- FR-009: O algoritmo é independente de modalidade: recebe atributos e pesos como parâmetros.
- FR-010: Jogadores sem avaliação entram com a nota padrão definida na feature 003.

## Fora de escopo
- Restrições "jogar junto / separado" (o algoritmo deve aceitar restrições no futuro, mas não no MVP).
- Evitar repetir os mesmos times de partidas anteriores (Fase 2).
- Balanceamento por posição (necessário para futebol de campo / vôlei na Fase 4).

## Critérios de sucesso
- SC-001: Em testes com dados simulados, a diferença de força total entre times é menor que 5% em pelo menos 95% dos casos.
- SC-002: Da lista fechada aos times compartilhados em menos de 30 segundos.
- SC-003: Após as partidas, a maioria dos jogadores avalia o jogo como "equilibrado" (pesquisa simples no app ou informal no grupo).
