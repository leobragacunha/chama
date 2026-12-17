// T122 — E2E da criação de grupo (US2), num navegador de verdade. Cobre os hooks da T054 e as páginas
// "Meus grupos" (T123), "Novo grupo" (T055) e a página do grupo (T056).
// Referências: spec US2 (cenários 1–3), FR-007, FR-008, FR-009, FR-024.
//
// A jornada "Meus grupos → Novo grupo → página do grupo → Meus grupos" foi dividida em CENÁRIOS
// independentes (um teste = um cenário). O que um cenário precisa vem da PREPARAÇÃO (conta criada
// pelo Auth, sessão já aberta, grupo criado pelo adaptador), nunca de outro teste ter rodado antes.
//
// Nada de futsal escrito aqui (princípio II): as modalidades esperadas são lidas do catálogo.
// Os textos procurados na tela vêm de src/app/strings/pt-BR.ts (newGroupTexts, myGroupsTexts...),
// que são o contrato com as páginas.
//
// Pré-requisitos: Supabase local rodando (`npm run supabase:up`).
import { expect, test, type Page } from '@playwright/test';
import { loadEnv } from 'vite';
import { createSupabaseGroups } from '@/data/supabase/groups';
import {
  groupFieldErrorMessages,
  myGroupsTexts,
  newGroupTexts,
  pageTitles,
  roleLabels,
} from '@/app/strings/pt-BR';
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

test.afterAll(async () => {
  await cleanupTestData();
});

const GROUP = { name: 'Futsal de quinta', description: 'Quadra do clube, às 20h.' };

// ---------------------------------------------------------------------------------------------
// Cenários
// ---------------------------------------------------------------------------------------------

test.describe('Novo grupo', () => {
  // Nenhum destes testes depende do que outro criou: uma conta só, da preparação, serve aos três.
  let account: TestUser;
  test.beforeAll(async () => {
    account = await createTestUser();
  });

  test('de Meus grupos, cria o grupo e cai na página dele com o nome e a descrição', async ({
    page,
  }) => {
    await openNewGroupForm(page, account);

    await page.getByLabel(newGroupTexts.name).fill(GROUP.name);
    await page.getByLabel(newGroupTexts.description).fill(GROUP.description);
    await page.getByRole('button', { name: newGroupTexts.submit }).click();

    await expect(page).toHaveURL(/\/grupos\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(GROUP.name);
    await expect(page.getByText(GROUP.description)).toBeVisible();
  });

  test('as opções de modalidade são as disponíveis no catálogo (no MVP, só futsal)', async ({
    page,
  }) => {
    const expected = await availableModalityNames();
    await openNewGroupForm(page, account);

    await page.getByRole('combobox', { name: newGroupTexts.modality }).click();

    await expect(page.getByRole('option')).toHaveText(expected);
  });

  test('sem nome, mostra o erro junto do campo do nome', async ({ page }) => {
    await openNewGroupForm(page, account);

    await page.getByRole('button', { name: newGroupTexts.submit }).click();

    // A descrição acessível do campo é a dica + o erro: basta conter o erro.
    await expect(page.getByLabel(newGroupTexts.name)).toHaveAccessibleDescription(
      new RegExp(escapeRegExp(groupFieldErrorMessages.name.required)),
    );
  });
});

test('sem nome, nenhum grupo é criado', async ({ page }) => {
  // Conta própria: a contagem não pode enxergar grupos criados por outros cenários.
  const account = await createTestUser();
  await openNewGroupForm(page, account);

  await page.getByRole('button', { name: newGroupTexts.submit }).click();
  // Ponto de sincronia: a tela já respondeu ao envio (a recusa em si é conferida no outro cenário).
  await expect(page.getByText(groupFieldErrorMessages.name.required)).toBeVisible();

  expect(await groupCountCreatedBy(account.profileId)).toBe(0);
});

test('um grupo criado aparece em Meus grupos, com o papel de organizador', async ({ page }) => {
  const account = await createTestUser();
  // Preparação: o grupo é criado pelo adaptador (a criação pela tela tem o próprio cenário).
  await createSupabaseGroups(() => account.client).createGroup({
    name: GROUP.name,
    modalityId: await availableModalityId(),
  });

  await openSignedIn(page, account);

  await expect(
    page.getByRole('link', { name: new RegExp(escapeRegExp(GROUP.name)) }),
  ).toContainText(roleLabels.organizer);
});

// ---------------------------------------------------------------------------------------------
// Utilitários
// ---------------------------------------------------------------------------------------------

/** Abre "Meus grupos" já logado e segue o link "Novo grupo", como a pessoa faria. */
async function openNewGroupForm(page: Page, account: TestUser) {
  await openSignedIn(page, account);
  await page.getByRole('link', { name: myGroupsTexts.newGroup }).click();
  // Confere a PREPARAÇÃO: se falhar aqui, o problema é chegar ao formulário.
  await expect(page.getByRole('heading', { level: 1 }), 'preparação: formulário aberto').toHaveText(
    pageTitles.newGroup,
  );
}

/** Nomes das modalidades disponíveis no catálogo, na ordem em que a porta as lista (por nome). */
async function availableModalityNames(): Promise<string[]> {
  const { data, error } = await serviceClient()
    .from('modalities')
    .select('name')
    .eq('is_available', true)
    .order('name');
  if (error) throw new Error(`Falha ao ler o catálogo: ${error.message}`);
  return data.map((modality) => modality.name);
}

/** Uma modalidade disponível do catálogo (para criar grupo na preparação). */
async function availableModalityId(): Promise<string> {
  const { data, error } = await serviceClient()
    .from('modalities')
    .select('id')
    .eq('is_available', true)
    .limit(1)
    .single();
  if (error) throw new Error(`Nenhuma modalidade disponível no catálogo: ${error.message}`);
  return data.id;
}

async function groupCountCreatedBy(profileId: string) {
  const { count, error } = await serviceClient()
    .from('groups')
    .select('id', { count: 'exact', head: true })
    .eq('created_by', profileId);
  if (error) throw new Error(`Falha ao contar grupos: ${error.message}`);
  return count;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
