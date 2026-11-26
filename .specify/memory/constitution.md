# Constituição do Chama

O **Chama** é um app para grupos de amigos organizarem partidas de esportes coletivos e dividirem
times equilibrados. O MVP cobre apenas **futsal** e apenas **jogadores de linha**.

## Core Principles

### I. Simplicidade incremental

- O escopo atual é: uma única modalidade (futsal) e um único tipo de jogador avaliado (linha).
- O MVP DEVE permitir criar e gerenciar mais de um grupo, ainda que a validação se concentre em
  um grupo principal.
- Nenhuma funcionalidade fora do escopo da fase atual DEVE ser implementada "por precaução".
- YAGNI vale para **features**; NÃO vale para o **desenho do domínio** (ver princípio II).

**Justificativa**: entregar rápido o que o grupo usa de fato, sem fechar a porta para crescer.

### II. Núcleo agnóstico de esporte, configurável por grupo

- Grupos, membros, partidas, presença, atributos, avaliações e divisão de times formam um núcleo
  que NÃO conhece nenhum esporte específico.
- Tudo que é específico de uma modalidade — jogadores por time, posições, lista de atributos,
  pesos, escala de notas, vagas por partida, número de times — DEVE ser **configuração (dados)**,
  nunca regra codificada.
- O sistema DEVE oferecer uma **configuração padrão** para cada modalidade.
- Cada grupo DEVE poder personalizar livremente a configuração das suas modalidades, partindo do
  padrão. A configuração de um grupo NÃO afeta nenhum outro grupo.
- Adicionar um esporte novo NÃO PODE exigir alteração na lógica do núcleo.

**Justificativa**: o produto é para esportes coletivos em geral, e cada turma joga do seu jeito;
o núcleo só lê a configuração que o grupo escolheu.

### III. Algoritmo de divisão de times isolado, determinístico e testado

- O balanceamento DEVE ser uma função pura: recebe jogadores (com notas efetivas), configuração
  da modalidade, número de times e uma semente; devolve os times e uma métrica de equilíbrio.
- NÃO PODE depender de UI, banco de dados ou rede.
- Mesma entrada + mesma semente DEVE produzir o mesmo resultado.
- DEVE ter testes automatizados, incluindo obrigatoriamente os casos-limite: número ímpar de
  jogadores, jogadores sem avaliação, notas todas iguais e menos jogadores que o mínimo.

**Justificativa**: é o coração do produto; precisa ser confiável, reproduzível e fácil de evoluir.

### IV. Justiça explicável

- Todo resultado de divisão DEVE poder ser explicado ao grupo: a força de cada time e a diferença
  entre eles DEVEM ser exibíveis.
- Balanceamentos do tipo "caixa-preta" NÃO são aceitos.

**Justificativa**: o grupo só confia na divisão se entender por que ela é justa.

### V. Avaliações transparentes e auditáveis

- Avaliações NÃO são dados sensíveis: todo membro de um grupo PODE ver as notas de todos os
  membros desse grupo.
- Somente organizadores avaliam. Um organizador PODE, a qualquer momento, editar a avaliação de
  qualquer membro do grupo, inclusive a própria.
- Quando há vários organizadores, vale a avaliação mais recente.
- Toda modificação de avaliação DEVE ficar registrada (data/hora e organizador que modificou).
- Qualquer membro PODE solicitar a um organizador a revisão de notas, a qualquer momento.
- Dados de um grupo NUNCA DEVEM ser visíveis para quem não é membro desse grupo, com uma única
  exceção: quem possui um convite válido (link de convite não revogado ou convite direto
  pendente) PODE ver **apenas o nome do grupo**, para decidir se entra. Nenhum outro dado
  (membros, notas, configuração, partidas) DEVE ser exibido antes da entrada.

**Justificativa**: o grupo é formado por amigos; as notas são uma ferramenta para equilibrar os
times, e transparência mais histórico de alterações geram confiança no resultado. A exceção do
convite evita que a pessoa confirme a entrada sem saber em qual grupo está entrando.

### VI. Mais rápido que o WhatsApp

- As ações frequentes (confirmar/desistir de presença, ver quem vai) DEVEM ser concluídas em poucos
  toques e sem fricção.
- Qualquer fluxo que torne essas ações mais lentas que mandar uma mensagem no grupo DEVE ser revisto.

**Justificativa**: o concorrente real é a lista no WhatsApp; se for mais lento, ninguém usa.

### VII. Testes como contrato

- Regras de negócio — vagas, lista de espera, permissões de organizador, agregação de notas e
  balanceamento — DEVEM ter testes automatizados antes de serem consideradas prontas.
- Os critérios de aceite DEVEM ser definidos e aprovados pelo desenvolvedor.

**Justificativa**: os testes são a definição verificável de "pronto".

## Restrições adicionais

- Interface em português (Brasil); código, identificadores e commits em inglês.
- Mobile-first: a maioria dos usuários acessa pelo celular.
- Permissões mínimas: apenas organizadores criam partidas, fecham listas, oficializam times e
  alteram a configuração das modalidades do grupo.

## Fluxo de desenvolvimento e portões de qualidade

- Cada feature segue o ciclo Spec Kit: specify → clarify → plan → tasks → analyze → implement.
- Os critérios de aceite de cada spec DEVEM ser aprovados pelo desenvolvedor antes do plano
  (princípio VII).
- Uma tarefa de regra de negócio só é concluída com seus testes automatizados passando.

## Governance

- Esta constituição prevalece sobre preferências de implementação.
- Mudanças nela exigem justificativa registrada e atualização de versão (semver):
  MAJOR para remoção ou redefinição incompatível de princípios; MINOR para princípio ou seção
  nova ou expandida; PATCH para esclarecimentos e ajustes de redação.
- Toda spec e todo plano DEVEM declarar conformidade com os princípios II e III quando tocarem em modalidade ou divisão de times.
- O "Constitution Check" de cada plano DEVE verificar todos os princípios; violações exigem justificativa explícita na seção de complexidade do plano.
- A leitura de `docs/` e `speckit-inputs/` é livre. Qualquer alteração nessas pastas DEVE ser
  precedida da apresentação do diff exato ao desenvolvedor e de sua autorização explícita; a
  autorização vale apenas para o diff aprovado, e mudanças adicionais exigem novo pedido.

**Version**: 2.4.0 | **Ratified**: 2026-11-15 | **Last Amended**: 2026-11-26
