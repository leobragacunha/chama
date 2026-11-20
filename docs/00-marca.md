# Marca — Chama

## Nome
**Chama**

## Por que esse nome
- **"Chama a galera"**: é o gesto que dá início a qualquer jogo entre amigos, e isso vale para qualquer esporte (futsal, vôlei, basquete, futevôlei…).
- **Duplo sentido com fogo**: rende um logo forte e combina com a gamificação futura (ex.: "sequência em chamas" para quem não falta).
- É curto, fácil de falar e funciona como verbo: "chama no Chama".

## Nome nas lojas (sugestão)
Por ser uma palavra comum, nas lojas o nome deve vir acompanhado de um descritor:
- **Chama: organize seu jogo**
- Alternativa: **Chama — times equilibrados**

## Slogan (rascunho)
> Chama a galera, monta o time.

## Identidade visual

### Logo

A logo do Chama é um balão de conversa laranja com uma chama recortada no centro (opção B2, "Chama vazada"). O balão representa chamar os amigos para jogar. A chama é o nome do app e a energia do jogo. Como a chama é um recorte, ela assume a cor do fundo e funciona tanto no tema claro quanto no escuro.

Os arquivos ficam na pasta `assets/`:

- `assets/logo/`: símbolo, logo horizontal e nome, em SVG e PNG
- `assets/app-icon/`: ícones de iOS e Android e imagem da tela de abertura
- `assets/favicon/`: ícones para web e PWA
- `assets/fonts/`: Bricolage Grotesque Bold, a fonte do nome

Regras de uso:

- Em fundo claro, use `chama-logo.svg`. Em fundo escuro, use `chama-logo-on-dark.svg`.
- Sobre fotos ou fundos coloridos, use as versões de uma cor (`-black` ou `-white`).
- Não estique, não gire e não mude as cores do símbolo.
- Deixe uma margem livre ao redor da logo de pelo menos metade da altura do símbolo.

### Cores da marca

| Nome  | Hex       | Papel                                      |
|-------|-----------|--------------------------------------------|
| Flame | `#FF4F1A` | Cor principal, símbolo e ações de destaque |
| Ink   | `#15161C` | Texto no tema claro e fundo do tema escuro |
| Cream | `#F5F1EA` | Fundo do tema claro e texto no tema escuro |

### Paleta do app

O app tem tema claro e tema escuro. No código, use sempre o nome do token (`primary`, `surface`, `text-secondary`) e nunca o hex direto. Assim, trocar de tema é só trocar o conjunto de valores.

| Token            | Tema claro | Tema escuro | Uso                                              |
|------------------|------------|-------------|--------------------------------------------------|
| `background`     | `#F5F1EA`  | `#15161C`   | Fundo das telas                                  |
| `surface`        | `#FFFFFF`  | `#1E1F27`   | Cards, folhas e modais                           |
| `surface-alt`    | `#EDE8DF`  | `#282A33`   | Campos, trilhas de progresso e áreas secundárias |
| `border`         | `#DDD6CA`  | `#34363F`   | Divisores e contornos                            |
| `text`           | `#15161C`  | `#F5F1EA`   | Texto principal                                  |
| `text-secondary` | `#5A5B66`  | `#B9B6AE`   | Texto de apoio, datas e legendas                 |
| `text-tertiary`  | `#6B6C77`  | `#8E8B85`   | Metadados e informações menos importantes        |
| `primary`        | `#FF4F1A`  | `#FF6A3D`   | Botão principal, progresso e destaques           |
| `on-primary`     | `#15161C`  | `#15161C`   | Texto e ícones sobre `primary`                   |
| `primary-text`   | `#C4380B`  | `#FF6A3D`   | Links e texto em laranja                         |
| `success`        | `#16774A`  | `#3DD68C`   | Presença confirmada e times equilibrados         |
| `warning`        | `#8A5C00`  | `#FFB627`   | Avisos (ex.: faltam jogadores)                   |
| `error`          | `#C9302C`  | `#FF6B6B`   | Erros e cancelamentos                            |
| `xp`             | `#FFB627`  | `#FFB627`   | Gamificação: XP, conquistas e ranking            |
| `team-1`         | `#2F5BD3`  | `#7AA2FF`   | Primeiro time na divisão                         |
| `team-2`         | `#6A3FCF`  | `#B79CFF`   | Segundo time na divisão                          |

### Regras de cor

- **Texto em botões laranja é sempre escuro (`on-primary`), nunca branco.** Branco sobre `#FF4F1A` tem contraste de só 3,3:1. O quase preto chega a 5,5:1.
- **Texto laranja no tema claro usa `primary-text` (`#C4380B`).** O laranja da marca sobre o creme não tem contraste suficiente para leitura.
- **O laranja é mais claro no tema escuro (`#FF6A3D`)**, para manter o brilho sobre o fundo escuro.
- **O dourado (`xp`) é só para gamificação.** Não use em botões nem em avisos, para não competir com o laranja.
- **As cores dos times (`team-1`, `team-2`) servem só para identificar times.** Elas não se confundem com o laranja da marca nem com `success` e `error`.
- **Todo texto deve ter contraste de pelo menos 4,5:1 com o fundo** (3:1 para texto a partir de 24px).

## Pesquisa de mercado (nov/2026)
- Não encontramos nenhum app de esportes ou de organização de jogos chamado "Chama".
- Os apps "Chama" que existem são de outras áreas: delivery de comida (Chama!), transporte (Chama Driver, Chama99) e compras (Chama A Guria).
- **Ponto de atenção:** o concorrente **Chega+** (organização de peladas) tem um nome parecido no mesmo nicho. Por isso o visual e o descritor do Chama precisam ser bem diferentes.
- Descartado: **Resenha**. Já existe o app "Resenha Fut", e um concorrente direto (Sorteio de Times, da Seven Software) usa "resenha" internamente.

## Pendências antes de oficializar
- [ ] Busca no INPI (busca.inpi.gov.br), na classe de software e aplicativos
- [ ] Domínio (`chama.app`, `chama.com.br` ou variações, como `chamaojogo.com.br`)
- [ ] @ no Instagram / TikTok
- [ ] Busca direta na Google Play e na App Store
