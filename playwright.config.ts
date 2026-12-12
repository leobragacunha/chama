// Configuração do Playwright: testes de ponta a ponta (E2E), research R14.
// Pergunta que estes testes respondem: "Uma pessoa real consegue completar o fluxo?"
// O Playwright abre um navegador de verdade, clica e digita como um usuário.
//
// O Chama é mobile-first (constituição), então os dois "projetos" simulam celulares:
//   mobile-chrome → motor Chromium (Chrome do Android)
//   mobile-safari → motor WebKit   (Safari do iPhone)
//
// Pré-requisitos: Supabase local rodando (`npm run supabase:up`, que também garante as Edge
// Functions) e navegadores instalados
// (`npx playwright install chromium webkit`, uma vez por máquina).
import { defineConfig, devices } from '@playwright/test';

const PORT = 5173;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: 'tests/e2e',
  // Os fluxos E2E compartilham o mesmo banco local; um arquivo por vez evita interferência.
  fullyParallel: false,
  workers: 1,
  // No CI (T115): impede um `test.only` esquecido e tenta de novo uma vez antes de falhar.
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',

  use: {
    baseURL: BASE_URL,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    // Guarda um "filme" do teste (passos, rede, tela) só quando ele falha na nova tentativa.
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // Para ASSISTIR a um teste em velocidade humana: espera N ms entre as ações. Ex. (PowerShell):
    //   $env:PW_SLOWMO = '800'; npx playwright test --headed -g "nome do teste"
    // Sem a variável, 0: os testes rodam na velocidade normal.
    launchOptions: { slowMo: Number(process.env.PW_SLOWMO ?? 0) },
  },

  projects: [
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
    { name: 'mobile-safari', use: { ...devices['iPhone 14'] } },
  ],

  // Sobe o servidor do Vite antes dos testes (ou reaproveita um que já esteja rodando).
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
