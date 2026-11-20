Crie a constituição do **Chama**, um app para grupos de amigos organizarem partidas de esportes coletivos e dividirem times equilibrados. O MVP é apenas futsal, apenas jogadores de linha. Use os princípios abaixo.

## Princípios

### I. Simplicidade incremental
Começamos com um único grupo, uma única modalidade (futsal) e um único tipo de jogador (linha). Nenhuma funcionalidade fora do escopo da fase atual deve ser implementada "por precaução". YAGNI vale para features; não vale para o desenho do domínio (ver princípio II).

### II. Núcleo agnóstico de esporte
Grupos, membros, partidas, presença, atributos, avaliações e divisão de times formam um núcleo que não conhece nenhum esporte específico. Tudo que é específico de uma modalidade — jogadores por time, posições, lista de atributos, pesos, escala de notas — é **configuração (dados)**, nunca regra codificada. Adicionar um esporte novo não pode exigir alterar a lógica do núcleo.

### III. Algoritmo de divisão de times isolado, determinístico e testado
O balanceamento é uma função pura: recebe jogadores (com notas efetivas), configuração da modalidade, número de times e uma semente; devolve os times e uma métrica de equilíbrio. Não depende de UI, banco ou rede. Mesma entrada + mesma semente = mesmo resultado. Tem testes automatizados obrigatórios, incluindo casos-limite (número ímpar de jogadores, jogadores sem avaliação, notas todas iguais, menos jogadores que o mínimo).

### IV. Justiça explicável
Todo resultado de divisão deve poder ser explicado ao grupo: a força de cada time e a diferença entre eles são exibíveis. Evitar "caixas-pretas" no balanceamento.

### V. Privacidade e respeito nas avaliações
Avaliações entre membros são sensíveis. As avaliações serão feitas por um membro com privilégios dentro do grupo (um organizador). A qualquer momento ele poderá editar a avaliação de qualquer pessoa pertencente ao grupo, inclusive a própria avaliação. Dados de um grupo nunca são visíveis para quem não é membro.

### VI. Mais rápido que o WhatsApp
As ações frequentes (confirmar/desistir de presença, ver quem vai) devem ser concluídas em poucos toques e sem fricção. Qualquer fluxo que torne essas ações mais lentas que mandar uma mensagem no grupo deve ser revisto.

### VII. Testes como contrato
Regras de negócio (vagas, lista de espera, permissões de organizador, agregação de notas, balanceamento) têm testes automatizados antes de serem consideradas prontas. Os critérios de aceite devem ser definidos e aprovados pelo desenvolvedor.

## Restrições adicionais
- Interface em português (Brasil); código, identificadores e commits em inglês.
- Mobile-first: a maioria dos usuários vai acessar pelo celular.
- Permissões mínimas: apenas organizadores criam partidas, fecham listas e oficializam times.

## Governança
- Esta constituição prevalece sobre preferências de implementação.
- Mudanças nela exigem justificativa registrada e atualização de versão.
- Toda spec e todo plano devem declarar conformidade com os princípios II e III quando tocarem em modalidade ou divisão de times.
