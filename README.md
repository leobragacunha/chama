# Chama 🔥

> **Chama a galera, monta o time.**

**Chama** é um app para **organizar partidas recorrentes entre grupos de amigos** e **dividir os times da forma mais equilibrada possível**, com base nos atributos de cada jogador.

> Fase atual: **MVP — Futsal, apenas jogadores de linha.**

## Como esta pasta está organizada

```
.
├── README.md                     ← você está aqui
├── CLAUDE.md                     ← contexto permanente para o Claude Code
├── docs/                         ← raciocínio do produto (fonte da verdade "humana")
│   ├── 00-marca.md
│   ├── 01-visao-produto.md
│   ├── 02-roadmap.md
│   ├── 03-modelo-dominio.md
│   ├── 04-glossario.md
│   └── 05-questoes-em-aberto.md
└── speckit-inputs/               ← textos prontos para colar nos comandos do Spec Kit
    ├── 00-constitution.md        → /speckit.constitution
    ├── 001-grupos-e-membros.md   → /speckit.specify
    ├── 002-partidas-e-presenca.md→ /speckit.specify
    ├── 003-avaliacao-jogadores.md→ /speckit.specify
    ├── 004-divisao-de-times.md   → /speckit.specify
    └── 99-plan-stack.md          → /speckit.plan (preencher antes)
```

**`docs/`** guarda o *porquê* e a visão de longo prazo. **`speckit-inputs/`** guarda o *o quê* de cada feature, no formato que o Spec Kit espera receber. O Spec Kit vai gerar seus próprios arquivos em `.specify/` e `specs/` a partir desses inputs.

## Passo a passo com o GitHub Spec Kit + Claude Code

### 1. Instalar e inicializar

```bash
uv tool install specify-cli --from git+https://github.com/github/spec-kit.git
cd chama
specify init --here --integration claude
claude
```

### 2. Constituição (uma vez)

```
/speckit.constitution <cole o conteúdo de speckit-inputs/00-constitution.md>
```
Gera `.specify/memory/constitution.md`. Revise antes de seguir.

### 3. Uma feature por vez, nesta ordem

Para **cada** arquivo `001` → `004`:

```
/speckit.specify  <cole o conteúdo do arquivo da feature>
/speckit.clarify          # responda às perguntas — muitas já estão em docs/05-questoes-em-aberto.md
/speckit.plan     <cole speckit-inputs/99-plan-stack.md na primeira vez>
/speckit.tasks
/speckit.analyze          # checa consistência spec ↔ plan ↔ tasks
/speckit.implement
```

Só comece a feature seguinte quando a anterior estiver funcionando. A ordem importa: **times dependem de avaliações, que dependem de membros, que dependem de grupos.**

### 4. Dicas

- Os marcadores `[NEEDS CLARIFICATION]` nos inputs são intencionais: o `/speckit.clarify` vai trabalhar em cima deles.
- Decisões tomadas no `clarify` devem voltar para `docs/05-questoes-em-aberto.md` (marque como resolvida), para manter a visão alinhada.
- Ao escalar para outro esporte, **não crie código novo de domínio**: crie uma nova configuração de modalidade (ver `docs/03-modelo-dominio.md`).
