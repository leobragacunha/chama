// Utilitários de sessão dos testes E2E (extraído de account-auth.spec.ts na T122, para servir a
// todos os arquivos E2E).
import { expect, type Page } from '@playwright/test';
import { pageTitles } from '@/app/strings/pt-BR';
import { readIntegrationEnv, type TestUser } from '../../integration/helpers/supabase';

/**
 * Abre o app já logado como `user`, sem passar pelo formulário de login (que tem testes próprios).
 * Copia a sessão que a preparação obteve para o armazenamento do navegador, onde o cliente do
 * Supabase a procura (chave padrão `sb-<primeira parte do endereço>-auth-token`).
 * Se o adaptador da T044 mudar onde guarda a sessão, este utilitário muda junto.
 * Termina em "Meus grupos" (/grupos).
 */
export async function openSignedIn(page: Page, user: TestUser) {
  const { data } = await user.client.auth.getSession();
  if (!data.session) throw new Error('openSignedIn: a conta de teste não tem sessão');
  const storageKey = `sb-${new URL(readIntegrationEnv().url).hostname.split('.')[0]}-auth-token`;

  await page.goto('/entrar');
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [
    storageKey,
    JSON.stringify(data.session),
  ] as const);
  await page.goto('/grupos');

  // Confere a PREPARAÇÃO: se falhar aqui, o problema é abrir a sessão, não o cenário do teste.
  await expect(page.getByRole('heading', { level: 1 }), 'preparação: sessão aberta').toHaveText(
    pageTitles.groups,
  );
}
