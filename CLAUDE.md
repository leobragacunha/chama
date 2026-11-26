# CLAUDE.md — Contexto do projeto

## O que é
**Chama** é um app para grupos de amigos que praticam esportes coletivos juntos. Dois objetivos centrais:
1. **Organização**: saber quem vai na próxima partida (confirmação de presença).
2. **Equilíbrio**: dividir os times de forma justa com base nos atributos de cada jogador.

## Escopo atual (MVP)
- Modalidade: **somente futsal**.
- Jogadores avaliados: **somente jogadores de linha** (goleiro não é avaliado nem balanceado).
- Qualquer coisa fora disso é **fora de escopo** — não implemente, mas não feche a porta.

## Implementações futuras
Após o MVP, serão criadas novas implementações.
- Todas as decisões de projeto devem ser tomadas pensando na escalabilidade da aplicação
- Exemplo: o MVP só irá contemplar futsal, mas futuramente a lógica será replicada para outros esportes, como volei, beach tennis, etc. 

## Regras para o Claude Code
- Leia `docs/` antes de propor arquitetura; `docs/03-modelo-dominio.md` define as entidades.
- A constituição em `.specify/memory/constitution.md` tem precedência sobre preferências de implementação.
- **Toda alteração de arquivo exige confirmação por clique** do desenvolvedor, na janela de permissão do Claude Code (que já mostra o diff). Não é preciso apresentar o diff no chat antes; a janela de confirmação é suficiente. Uma confirmação vale apenas para a alteração mostrada.
- **Sempre** altere arquivos pelas ferramentas de edição (Edit/Write), nunca por comandos de shell (`sed`, `cat >`, redirecionamentos etc.), para que a confirmação por clique aconteça.
- **NENHUMA** tarefa do `tasks.md` pode ser executada sem confirmação por clique do desenvolvedor. Execute uma tarefa por vez, anunciando qual (ID e descrição) antes de começar.
- **NUNCA** inicie o desenvolvimento de uma feature (/speckit-implement ou escrita de código de aplicação) sem confirmação explícita do desenvolvedor na mensagem atual.
- **Nunca** codifique regras de futsal (nº de jogadores, atributos, posições) diretamente na lógica. Elas são **dados de configuração da modalidade**.
- O algoritmo de divisão de times deve ser **determinístico dado uma semente**, testável isoladamente e independente da UI.
- Idioma da interface: **português (Brasil)**. Código e identificadores: inglês.
- Nome do produto na interface: **Chama** (ver `docs/00-marca.md`). Nome técnico do projeto/pacote: `chama`.
- Ao encontrar ambiguidade, consulte `docs/05-questoes-em-aberto.md`; se não estiver resolvida lá, pergunte em vez de supor.

