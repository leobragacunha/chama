// T037 — E2E do esqueleto do app: rotas e rota protegida, num navegador de verdade
// (Chrome Android e Safari iPhone, ver playwright.config.ts).
//
// Enquanto não existe login (T038/T044), toda visita é de alguém deslogado — exatamente o cenário
// que estes testes cobrem. O caso "logado vê a página" entra com o login (T041).
import { expect, test } from '@playwright/test';

test('rota protegida manda quem não entrou para /entrar, guardando o destino', async ({ page }) => {
  await page.goto('/grupos/abc/membros?aba=2');

  await expect(page).toHaveURL('/entrar?redirect=%2Fgrupos%2Fabc%2Fmembros%3Faba%3D2');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Entrar');
});

test('o início leva quem não entrou a /entrar, com destino /grupos', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL('/entrar?redirect=%2Fgrupos');
});

test('rota pública abre direto, sem pedir login', async ({ page }) => {
  await page.goto('/cadastro');

  await expect(page).toHaveURL('/cadastro');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Criar conta');
});

test('endereço que não existe mostra "Página não encontrada"', async ({ page }) => {
  await page.goto('/nao-existe');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Página não encontrada');
});
