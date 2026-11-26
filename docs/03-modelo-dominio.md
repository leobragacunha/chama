# Modelo de Domínio

Este documento descreve as entidades do negócio **sem decidir tecnologia**. O ponto central é separar o **núcleo genérico** (vale para qualquer esporte) da **configuração da modalidade** (específica de cada esporte).

## Visão geral

```
Usuário ──< Membro >── Grupo ──< Partida ──< Presença
                         │          │
                         │          └──< Divisão de Times ──< Time ──< Escalação
                         │
                         └── Modalidade (configuração)
                                 ├── Posições
                                 └── Atributos
Membro ──< Avaliação (atributo, nota, avaliador)
```

## Núcleo genérico

### Usuário
Pessoa com conta no app. Pode participar de vários grupos.
- nome, e-mail, nome de usuário (opcional), foto (opcional) e senha; e-mail e nome de usuário são únicos.
- Futuro (backlog): telefone, também único, para login e busca.
- só o próprio usuário edita esses dados.

### Grupo
Conjunto de amigos que jogam juntos.
- nome, modalidade, código ou link de convite
- uma modalidade no MVP, preparado para várias
- é no grupo que se configuram os detalhes de uma modalidade. Exemplo: um grupo pode ter 5 atributos para a modalidade futsal, e outro grupo pode ter 6 tributos, totalmente diferentes do primeiro.

### Membro
Vínculo Usuário ↔ Grupo.
- papel: `organizador` | `jogador`
- posição preferida (no MVP, sempre "linha")
- status: ativo / inativo
- Os atributos e notas pertencem ao **Membro**, não ao Usuário — a mesma pessoa pode ser craque no futsal e fraca no vôlei.
- Novos membros serão criados sempre com 60% da nota total disponível para cada atributo (Exemplo: se a avaliação de um atributo vai de 0 a 100, ele recebe nota 60)
- Novos membros serão sinalizados com uma flag enquanto não forem avaliados pelos organizadores. Todos do grupo poderão ver a flag.

### Convidado
Pessoa adicionada por qualquer jogador, para compor uma partida.
- Não possui usuário
- A nota será dada pelo próprio jogador que convidou.

### Partida
Um encontro específico do grupo.
- data/hora, local, número de vagas, prazo para confirmação.
- o número de vagas será configurado anteriormente no grupo, mas será permitida a pelo organizador.
- status: `aberta` → `lista fechada` → `times definidos` → `realizada` | `cancelada`

### Presença
Resposta de um membro a uma partida.
- status: `confirmado` | `pendente` | `não vai` | `lista de espera`
- data/hora da resposta (usada para ordem de chegada / lista de espera)
- status pendente poderá ser utilizado somente pelo sistema. Organizadores não poderão definir status como `pendente`

### Divisão de Times
Resultado de um sorteio equilibrado para uma partida.
- número de times, semente usada, métrica de equilíbrio, quem gerou, se foi ajustada manualmente
- Pode haver várias divisões por partida (re-sortear); uma delas é marcada como **oficial**.

### Time / Escalação
- Time: nome ou cor, força total calculada
- Escalação: membro alocado num time (e posição, quando a modalidade exigir)

### Avaliação
Nota dada a um membro em um atributo.
- membro avaliado, atributo, nota, avaliador, data
- A **nota efetiva** de um membro num atributo é uma agregação das avaliações (a média aritmética de todos os atributos).

## Configuração da modalidade (dados, não código)

### Modalidade
- nome, jogadores por time (em quadra), mínimo de jogadores para a partida acontecer.
- uma mesma modalidade pode ser configurada de maneiras diferentes entre grupos
- o sistema deve oferecer uma configuração default de cada funcionalidade.

Exemplos de parâmetros configuráveis em uma modalidade:
- local e horário
- conjunto de posições
- conjunto de atributos por posição
- pesos de cada atributo no cálculo de nota efetiva

Para o MVP:
- Configuração padrão da modalidade futsal: 3 times, cada um com 4 pessoas. Se alguém marca opção de goleiro, a lista pode ter até 3 posições a mais. Atributos: [`tecnica`, `passe`, `finalização`, `defesa`, `fisico`, `garra`] 

### Exemplo — Futsal (MVP)

```yaml
modalidade: futsal
jogadores_por_time: 5          # incluindo goleiro.
jogadores_linha_por_time: 4
posicoes:
  - linha                      # única posição avaliada no MVP
  # - goleiro                  # Fase 2
escala_notas: 0-100
atributos_linha:
  - id: tecnica
    nome: Técnica / Controle de bola
    peso: 1.0
  - id: passe
    nome: Passe e visão de jogo
    peso: 1.0
  - id: finalizacao
    nome: Finalização
    peso: 1.0
  - id: defesa
    nome: Marcação / Defesa
    peso: 1.0
  - id: fisico
    nome: Velocidade e resistência
    peso: 1.0
  - id: garra
    nome: Disposição e vontade de jogo
    peso: 1.0
```

> Os atributos acima são uma **proposta inicial**. Lista final, escala e pesos estão em [questões em aberto](05-questoes-em-aberto.md).

### Como outra modalidade entraria (exemplo, Fase 4)

```yaml
modalidade: volei
jogadores_por_time: 6
posicoes: [levantador, ponteiro, central, oposto, libero]
atributos: [saque, recepcao, levantamento, ataque, bloqueio, defesa]
```

Nenhuma entidade do núcleo muda — só entra uma nova configuração.
