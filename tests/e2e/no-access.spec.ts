// T070 — E2E da página "sem acesso" (US4), num navegador de verdade. Escrito ANTES da página: falha
// até ela existir. Referências: spec US4 (cenário 2), FR-023, SC-007.
//
// O ponto central: grupo de que a pessoa NÃO participa e grupo que NÃO EXISTE mostram exatamente a
// mesma página. Se fossem diferentes, bastaria tentar endereços para descobrir quais grupos existem.
//
// Um teste = um cenário; o grupo do organizador é criado uma vez e os cenários só LEEM.
// Textos procurados: noAccessTexts e pageTitles de src/app/strings/pt-BR.ts.
//
// Pré-requisitos: Supabase local rodando (`npm run supabase:up`).
import { expect, test, type Page } from '@playwright/test';
import { loadEnv } from 'vite';
import { createSupabaseGroups } from '@/data/supabase/groups';
import { noAccessTexts, pageTitles } from '@/app/strings/pt-BR';
import {
  cleanupTestData,
  createTestUser,
  serviceClient,
  type TestUser,
} from '../integration/helpers/supabase';
import { openSignedIn } from './helpers/session';

// Os utilitários de conta leem as variáveis de .env.local (inclusive a chave secreta, que fica só
// neste processo do Node e nunca chega ao navegador).
Object.assign(process.env, loadEnv('test', process.cwd(), ''));

const GROUP_NAME = 'Futsal de quinta';

let outsider: TestUser;
let groupId: string;

test.beforeAll(async () => {
  const organizer = await createTestUser();
  outsider = await createTestUser();
  const { data: futsal, error } = await serviceClient()
    .from('modalities')
    .select('id')
    .eq('key', 'futsal')
    .single();
  if (error) throw new Error(`Futsal não está no catálogo: ${error.message}`);
  const group = await createSupabaseGroups(() => organizer.client).createGroup({
    name: GROUP_NAME,
    modalityId: futsal.id,
  });
  groupId = group.id;
});

test.afterAll(async () => {
  await cleanupTestData();
});

// ---------------------------------------------------------------------------------------------

test('quem não participa, ao abrir o grupo, vê a página "sem acesso"', async ({ page }) => {
  await openAs(page, outsider, `/grupos/${groupId}`);

  await expectNoAccessPage(page);
});

test('a página "sem acesso" não mostra o nome do grupo (FR-023)', async ({ page }) => {
  await openAs(page, outsider, `/grupos/${groupId}`);
  // Ponto de sincronia: a página já respondeu.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(noAccessTexts.title);

  await expect(page.getByText(GROUP_NAME)).toHaveCount(0);
});

test('um grupo que não existe mostra a mesma página "sem acesso"', async ({ page }) => {
  await openAs(page, outsider, `/grupos/${crypto.randomUUID()}`);

  await expectNoAccessPage(page);
});

test('quem não participa, ao abrir a lista de membros, vê a página "sem acesso"', async ({
  page,
}) => {
  await openAs(page, outsider, `/grupos/${groupId}/membros`);

  await expectNoAccessPage(page);
});

test('da página "sem acesso", o link leva a Meus grupos', async ({ page }) => {
  await openAs(page, outsider, `/grupos/${groupId}`);

  await page.getByRole('link', { name: noAccessTexts.backToMyGroups }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(pageTitles.groups);
});

// ---------------------------------------------------------------------------------------------

async function openAs(page: Page, user: TestUser, path: string) {
  await openSignedIn(page, user);
  await page.goto(path);
}

/** Título e explicação da página "sem acesso" (os mesmos para qualquer caso). */
async function expectNoAccessPage(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(noAccessTexts.title);
  await expect(page.getByText(noAccessTexts.description)).toBeVisible();
}
