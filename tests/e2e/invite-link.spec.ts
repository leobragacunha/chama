// T059 — E2E do convite por link (US3), num navegador de verdade. Escrito ANTES das páginas
// (T063 convite, T064 volta do cadastro/login, T065 links do grupo): falha até elas existirem.
// Referências: spec US3 (cenários 1, 3–7, 9), FR-014 a FR-016, FR-018, caso-limite "abrir o link
// logado com outra conta".
//
// As jornadas da tarefa ("anônimo → cadastro → confirmação → grupo" e "logado com outra conta →
// trocar de conta → confirmar") foram divididas em CENÁRIOS independentes (um teste = um cenário).
// Cada cenário cria o PRÓPRIO grupo e link na preparação (pelo adaptador e pelo cliente de serviço),
// então uma pessoa pode ser estranha em um grupo e membro em outro sem um teste ver o do outro.
//
// O Auth local limita logins (30 a cada 5 minutos) e o Playwright roda tudo duas vezes (Android e
// iPhone): por isso só 4 contas, criadas uma vez por projeto.
//
// Contrato com as páginas: os textos vêm de src/app/strings/pt-BR.ts (inviteTexts,
// inviteLinksTexts, errorMessages). Endereços:
//   /convite/:token                       página do convite (aberta a visitantes)
//   /cadastro e /entrar ?redirect=…       voltam para o convite depois de cadastrar ou entrar
//   /grupos/:groupId/convites             links do grupo (organizadores)
//
// Pré-requisitos: Supabase local rodando (`npm run supabase:up`).
import { expect, test, type Page } from '@playwright/test';
import { loadEnv } from 'vite';
import { createSupabaseGroups } from '@/data/supabase/groups';
import {
  errorMessages,
  inviteLinksTexts,
  inviteTexts,
  signInTexts,
  signUpTexts,
} from '@/app/strings/pt-BR';
import {
  cleanupTestData,
  createTestUser,
  serviceClient,
  uniqueTestIdentity,
  type TestUser,
} from '../integration/helpers/supabase';
import { openSignedIn } from './helpers/session';

// Os utilitários de conta leem as variáveis de .env.local (inclusive a chave secreta, que fica só
// neste processo do Node e nunca chega ao navegador).
Object.assign(process.env, loadEnv('test', process.cwd(), ''));

let organizer: TestUser;
let visitor: TestUser;
let switcher: TestUser;
let removedUser: TestUser;

test.beforeAll(async () => {
  [organizer, visitor, switcher, removedUser] = await Promise.all([
    createTestUser(),
    createTestUser(),
    createTestUser(),
    createTestUser(),
  ]);
});

test.afterAll(async () => {
  await cleanupTestData();
});

// ---------------------------------------------------------------------------------------------
// Gerar o link (T065)
// ---------------------------------------------------------------------------------------------

test('organizador gera um link na página de convites do grupo', async ({ page }) => {
  // Grupo SEM links: depois de gerar, o único endereço na tela é o novo.
  const { groupId } = await newGroup();
  await openSignedIn(page, organizer);
  await page.goto(`/grupos/${groupId}/convites`);

  await page.getByRole('button', { name: inviteLinksTexts.generate }).click();

  await expect(page.getByText(/\/convite\/[A-Za-z0-9]{22,}/)).toBeVisible();
});

test('organizador revoga um link: depois de confirmar, ele sai dos links ativos', async ({
  page,
}) => {
  const { groupId, token } = await newGroupWithLink();
  await openSignedIn(page, organizer);
  await page.goto(`/grupos/${groupId}/convites`);
  const activeLinks = page.getByRole('region', { name: inviteLinksTexts.activeTitle });
  // Confere a PREPARAÇÃO: o link do grupo aparece entre os ativos.
  await expect(activeLinks.getByText(token), 'preparação: link listado').toBeVisible();

  await page.getByRole('button', { name: inviteLinksTexts.revoke }).click();
  await page.getByRole('button', { name: inviteLinksTexts.confirmRevoke }).click();

  await expect(activeLinks.getByText(inviteLinksTexts.empty)).toBeVisible();
});

// ---------------------------------------------------------------------------------------------
// Quem ainda não tem sessão (FR-014)
// ---------------------------------------------------------------------------------------------

test('visitante sem sessão vê o nome do grupo e as opções de criar conta ou entrar', async ({
  page,
}) => {
  const { groupName, token } = await newGroupWithLink();

  await page.goto(`/convite/${token}`);

  await expect(page.getByText(groupName)).toBeVisible();
  await expect(page.getByRole('link', { name: inviteTexts.signUp })).toBeVisible();
  await expect(page.getByRole('link', { name: inviteTexts.signIn })).toBeVisible();
});

test('pelo link, quem cria a conta volta para a confirmação de entrada', async ({ page }) => {
  const { token } = await newGroupWithLink();
  const { email } = uniqueTestIdentity();
  await page.goto(`/convite/${token}`);

  await page.getByRole('link', { name: inviteTexts.signUp }).click();
  await page.getByLabel(signUpTexts.name, { exact: true }).fill('Caio Lima');
  await page.getByLabel(signUpTexts.email, { exact: true }).fill(email);
  await page.getByLabel(signUpTexts.password, { exact: true }).fill('senha-teste-123');
  await page.getByRole('button', { name: signUpTexts.submit }).click();

  await expect(page).toHaveURL(`/convite/${token}`);
  await expect(page.getByRole('button', { name: inviteTexts.confirm })).toBeVisible();
});

// ---------------------------------------------------------------------------------------------
// Confirmar ou recusar (FR-014, FR-015)
// ---------------------------------------------------------------------------------------------

test('logado, confirmar a entrada leva à página do grupo', async ({ page }) => {
  const { groupId, groupName, token } = await newGroupWithLink();
  await openInvite(page, visitor, token);

  await page.getByRole('button', { name: inviteTexts.confirm }).click();

  await expect(page).toHaveURL(`/grupos/${groupId}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(groupName);
});

test('recusar volta para Meus grupos sem entrar no grupo', async ({ page }) => {
  const { groupId, token } = await newGroupWithLink();
  await openInvite(page, visitor, token);

  await page.getByRole('button', { name: inviteTexts.decline }).click();
  // Ponto de sincronia: a tela já respondeu à recusa.
  await expect(page).toHaveURL('/grupos');

  expect(await membershipCount(groupId, visitor.profileId)).toBe(0);
});

test('quem já é membro é levado direto à página do grupo', async ({ page }) => {
  const { groupId, token } = await newGroupWithLink();
  await openSignedIn(page, organizer);

  await page.goto(`/convite/${token}`);

  await expect(page).toHaveURL(`/grupos/${groupId}`);
});

// ---------------------------------------------------------------------------------------------
// Logado com outra conta (caso-limite da spec)
// ---------------------------------------------------------------------------------------------

test('a confirmação mostra com qual conta a pessoa vai entrar', async ({ page }) => {
  const { token } = await newGroupWithLink();

  await openInvite(page, visitor, token);

  await expect(page.getByText(inviteTexts.joiningAs(visitor.email))).toBeVisible();
});

test('trocar de conta leva ao login, guardando o convite para depois', async ({ page }) => {
  const { token } = await newGroupWithLink();
  await openInvite(page, switcher, token);

  await page.getByRole('button', { name: inviteTexts.switchAccount }).click();

  await expect(page).toHaveURL(`/entrar?redirect=${encodeURIComponent(`/convite/${token}`)}`);
});

test('entrando pelo login aberto a partir do convite, volta à confirmação com a nova conta', async ({
  page,
}) => {
  const { token } = await newGroupWithLink();
  await page.goto(`/entrar?redirect=${encodeURIComponent(`/convite/${token}`)}`);

  await page.getByLabel(signInTexts.identifier).fill(visitor.email);
  await page.getByLabel(signInTexts.password, { exact: true }).fill(visitor.password);
  await page.getByRole('button', { name: signInTexts.submit }).click();

  await expect(page).toHaveURL(`/convite/${token}`);
  await expect(page.getByText(inviteTexts.joiningAs(visitor.email))).toBeVisible();
});

// ---------------------------------------------------------------------------------------------
// Links que não servem (FR-016, FR-018)
// ---------------------------------------------------------------------------------------------

test('link que não existe mostra a mensagem de convite inválido', async ({ page }) => {
  await page.goto(`/convite/${randomToken()}`);

  await expect(page.getByText(errorMessages.INVITE_INVALID)).toBeVisible();
});

test('quem foi removido vê a mensagem de removido', async ({ page }) => {
  const { groupId, token } = await newGroupWithLink();
  await addRemovedMember(groupId, removedUser);

  await openInvite(page, removedUser, token);

  await expect(page.getByText(errorMessages.MEMBER_REMOVED)).toBeVisible();
});

// ---------------------------------------------------------------------------------------------
// Utilitários
// ---------------------------------------------------------------------------------------------

/** Abre o app logado como `user` e depois o link do convite. */
async function openInvite(page: Page, user: TestUser, token: string) {
  await openSignedIn(page, user);
  await page.goto(`/convite/${token}`);
}

/** Grupo novo do organizador, sem links (pelo adaptador, já coberto pela T050). */
async function newGroup() {
  const { data: futsal, error } = await serviceClient()
    .from('modalities')
    .select('id')
    .eq('key', 'futsal')
    .single();
  if (error) throw new Error(`Futsal não está no catálogo: ${error.message}`);

  const groupName = `Grupo ${crypto.randomUUID().slice(0, 8)}`;
  const group = await createSupabaseGroups(() => organizer.client).createGroup({
    name: groupName,
    modalityId: futsal.id,
  });
  return { groupId: group.id, groupName };
}

/**
 * Grupo novo com um link ativo gravado direto no banco (a geração pela tela tem o próprio
 * cenário).
 */
async function newGroupWithLink() {
  const { groupId, groupName } = await newGroup();

  const token = randomToken();
  const { error } = await serviceClient()
    .from('invite_links')
    .insert({ group_id: groupId, token, created_by: organizer.profileId });
  if (error) throw new Error(`Falha ao criar link: ${error.message}`);

  return { groupId, groupName, token };
}

async function addRemovedMember(groupId: string, user: TestUser) {
  const { error } = await serviceClient().from('memberships').insert({
    group_id: groupId,
    profile_id: user.profileId,
    status: 'inactive',
    inactive_reason: 'removed',
    left_at: new Date().toISOString(),
  });
  if (error) throw new Error(`Falha ao adicionar removido: ${error.message}`);
}

async function membershipCount(groupId: string, profileId: string) {
  const { count, error } = await serviceClient()
    .from('memberships')
    .select('id', { count: 'exact', head: true })
    .eq('group_id', groupId)
    .eq('profile_id', profileId);
  if (error) throw new Error(`Falha ao contar vínculos: ${error.message}`);
  return count;
}

const BASE62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** Token no formato do banco (base62), sorteado pelo teste. */
function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => BASE62[byte % BASE62.length]).join('');
}
