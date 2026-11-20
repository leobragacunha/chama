# Chama — assets da marca

Logo escolhida: **opção B2 · Chama vazada**. É um balão de conversa laranja com uma chama recortada, que funciona em qualquer fundo porque a chama mostra a cor que estiver atrás.

## Cores

| Nome  | Hex       | Uso                                      |
|-------|-----------|------------------------------------------|
| Flame | `#FF4F1A` | Cor principal, símbolo, botões de destaque |
| Ink   | `#15161C` | Texto em fundo claro, fundo escuro        |
| Cream | `#F5F1EA` | Fundo claro, texto em fundo escuro, fundo do ícone |

As mesmas cores estão em `colors.json`, para importar no código.

## Estrutura

```
assets/
├── logo/
│   ├── svg/   vetores (use estes sempre que possível)
│   │   ├── chama-symbol.svg            símbolo laranja (padrão)
│   │   ├── chama-symbol-black.svg      símbolo em uma cor (escuro)
│   │   ├── chama-symbol-white.svg      símbolo em uma cor (branco)
│   │   ├── chama-logo.svg              símbolo + nome, para fundo claro
│   │   ├── chama-logo-on-dark.svg      símbolo + nome, para fundo escuro
│   │   ├── chama-logo-black.svg        símbolo + nome, uma cor escura
│   │   ├── chama-logo-white.svg        símbolo + nome, branco
│   │   ├── chama-wordmark.svg          só o nome, fundo claro
│   │   └── chama-wordmark-on-dark.svg  só o nome, fundo escuro
│   └── png/   as mesmas peças em PNG transparente
│       ├── chama-symbol*-{256,512,1024}.png
│       └── chama-logo*/chama-wordmark*@{1x,2x,3x}.png
├── app-icon/
│   ├── icon.png                        1024×1024, iOS e geral (sem transparência, sem cantos)
│   ├── icon.svg                        fonte vetorial do ícone
│   ├── adaptive-icon-foreground.png    Android adaptativo (camada da frente)
│   ├── adaptive-icon-background.png    Android adaptativo (fundo creme)
│   ├── adaptive-icon-monochrome.png    Android 13+ ícone temático
│   ├── play-store-512.png              ícone da Google Play
│   └── splash-icon.png                 símbolo para a tela de abertura (transparente)
├── favicon/
│   ├── favicon.ico                     16, 32 e 48 px
│   ├── favicon.svg
│   ├── favicon-16.png, favicon-32.png
│   ├── apple-touch-icon.png            180×180
│   ├── icon-192.png, icon-512.png      PWA
│   └── icon-maskable-512.png           PWA maskable
├── fonts/
│   ├── BricolageGrotesque-Bold.ttf     fonte do nome (licença OFL, pode ser usada no app)
│   └── OFL.txt
└── colors.json
```

Nos SVGs, as letras do nome já estão convertidas em contornos, então eles não dependem da fonte instalada.

## Como usar

### Expo / React Native (`app.json`)

```json
{
  "expo": {
    "name": "Chama",
    "icon": "./assets/app-icon/icon.png",
    "splash": {
      "image": "./assets/app-icon/splash-icon.png",
      "resizeMode": "contain",
      "backgroundColor": "#F5F1EA"
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/app-icon/adaptive-icon-foreground.png",
        "backgroundImage": "./assets/app-icon/adaptive-icon-background.png",
        "monochromeImage": "./assets/app-icon/adaptive-icon-monochrome.png",
        "backgroundColor": "#F5F1EA"
      }
    },
    "web": {
      "favicon": "./assets/favicon/favicon-32.png"
    }
  }
}
```

Para usar os SVGs como componentes em React Native, use `react-native-svg` com `react-native-svg-transformer`.

### Web (`<head>`)

```html
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#FF4F1A">
```

No `manifest.webmanifest`, use `icon-192.png`, `icon-512.png` e `icon-maskable-512.png` (com `"purpose": "maskable"`).

## Regras rápidas

- Em fundo claro, use `chama-logo.svg`. Em fundo escuro, use `chama-logo-on-dark.svg`.
- Sobre fotos ou fundos coloridos, use as versões de uma cor (`-black` ou `-white`).
- Não estique, não gire e não mude as cores do símbolo.
- Deixe uma margem livre ao redor da logo de pelo menos metade da altura do símbolo.
