# Input para /speckit.plan

> **Preencha antes de rodar o `/speckit.plan` pela primeira vez.** Os itens marcados com `?` ainda precisam ser decididos. Se você não tiver preferência, deixe "sem preferência — recomende" e o Claude Code vai propor opções com prós e contras.

## Plataforma
- Tipo de app: `?` (app mobile nativo · app multiplataforma (ex.: React Native/Expo, Flutter) · PWA / web responsivo)
- Prioridade de sistemas: `?` (Android primeiro? iOS? ambos?)

## Stack
- Front-end: `?`
- Back-end / API: `?` (ex.: backend próprio, ou BaaS como Supabase/Firebase)
- Banco de dados: `?`
- Autenticação: `?` (ver Q18 em `docs/05-questoes-em-aberto.md` e feature 001: e-mail, nome de usuário ou telefone + senha; recuperação de senha por link no e-mail). Sugestão do desenvolvedor: Supabase Auth.
- Hospedagem: `?`

## Restrições
- Orçamento de infraestrutura no início: `?` (ex.: "gratuito ou próximo disso")
- Quem vai manter o código: `?` (ex.: "eu sozinho, com ajuda do Claude Code")
- Experiência prévia com alguma linguagem/framework: `?`

## Requisitos não funcionais (já definidos)
- Mobile-first; interface em português (Brasil).
- Grupos de até ~30 membros; volume baixo de dados no MVP.
- Atualização da lista de presença perceptivelmente em tempo real (ou com atualização simples ao abrir a tela).
- O algoritmo de divisão de times deve ser um módulo isolado, puro e coberto por testes (constituição, princípio III).
- Configuração de modalidade armazenada como dados (constituição, princípio II).

## Texto sugerido para colar no comando

```
/speckit.plan Use <PLATAFORMA> com <FRONT-END>, <BACK-END> e <BANCO>. Autenticação via <AUTH>.
O algoritmo de divisão de times deve ser um módulo de domínio puro, sem dependências de framework,
com testes unitários e de propriedade. A configuração da modalidade (futsal) deve ser carregada
como dados (ex.: seed/JSON), não codificada. Priorize simplicidade e custo baixo de infraestrutura.
```
