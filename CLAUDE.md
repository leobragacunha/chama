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

## Testes e aprendizado
- O desenvolvedor usa o MVP para **aprender testes automatizados e back-end**. Conhece bem React, Vite e Supabase, mas está começando em testes; no futuro, o back-end pode migrar para Django, FastAPI ou Node.js.
- **Sempre opine sobre os testes** ao planejar ou implementar: o que testar, com qual tipo de teste e por quê. Explique os conceitos em português simples, conforme aparecem, mostrando o raciocínio e não só o código. O mesmo vale para as decisões de arquitetura de back-end.
- **UM** teste sempre testa **UM** cenário ou condição específica. Vale para todo tipo de teste: unidade, integração, E2E e scripts de verificação descartáveis.
  - Cada caso tem **um único motivo possível para falhar**: o que ele declara testar. Nada de problemas acidentais junto (ex.: testar uma nota inválida num grupo que nem existe).
  - Os dados de que um caso precisa vêm da **preparação**, nunca de outro caso ter rodado antes. Os casos não dependem uns dos outros.
  - Em testes de recusa, confira **o motivo** (ex.: o nome da restrição que recusou), e não só que houve recusa.
  - Ao revisar um teste, pergunte: "isto pode falhar por mais de um motivo?" e "isto depende de outro caso?". Se sim, separe os casos e mova o necessário para a preparação.

