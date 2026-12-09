// T041 — E2E da conta (US1): cadastro, sair, entrar e recuperar a senha, num navegador de verdade.
// Escrito ANTES das páginas (T044, T046–T048): falha até elas existirem.
// Referências: spec US1, FR-001 a FR-005, quickstart cenários 1–3.
//
// A jornada "cadastro → sair → entrar → esqueci a senha → redefinir → entrar" foi dividida em
// CENÁRIOS independentes (um teste = um cenário). Cada um prepara o que precisa pela API (conta
// criada pelo Auth, sessão já aberta), em vez de depender de outro teste ter rodado antes. Assim,
// se o cadastro quebrar, só o teste do cadastro fica vermelho.
//
// Textos procurados na tela (contrato com as páginas):
//   /cadastro         campos "Nome", "E-mail", "Senha", "Nome de usuário…" e botão "Criar conta";
//                     erros ligados ao campo (aria-describedby) — cenários da T046
//   /entrar           campos "E-mail ou nome de usuário", "Senha", botão "Entrar", link "Esqueci a senha"
//   /recuperar-senha  campo "E-mail" e botão "Enviar link"
//   /redefinir-senha  campo "Nova senha" e botão "Salvar nova senha" (depois, vai para /grupos)
//   área logada       botão "Sair" no cabeçalho (decidido em 2026-12-06; ver nota na T048)
//
// Pré-requisitos: Supabase local rodando, com o servidor de e-mail local (Mailpit, porta 54324).
import { expect, test, type Page } from '@playwright/test';
import { loadEnv } from 'vite';
import {
  errorMessages,
  fieldErrorMessages,
  forgotPasswordTexts,
  pageTitles,
  resetPasswordTexts,
} from '@/app/strings/pt-BR';
import {
  cleanupTestData,
  createTestUser,
  readIntegrationEnv,
  uniqueTestIdentity,
  type TestUser,
} from '../integration/helpers/supabase';

// Os utilitários de conta (tests/integration/helpers) leem as variáveis de .env.local, inclusive a
// chave secreta, que só existe neste processo do Node: ela nunca chega ao navegador nem ao app.
Object.assign(process.env, loadEnv('test', process.cwd(), ''));

test.afterAll(async () => {
  await cleanupTestData();
  await deleteTestEmails();
});

const NEW_PASSWORD = 'senha-nova-789';
const MAILPIT_URL = 'http://127.0.0.1:54324'; // supabase/config.jsonc, local_smtp.port

// ---------------------------------------------------------------------------------------------
// Cenários
// ---------------------------------------------------------------------------------------------

test('cadastro: quem preenche o formulário ganha uma conta e entra no app', async ({ page }) => {
  const { email, username } = uniqueTestIdentity();

  await signUpThroughForm(page, { email, username });

  await expect(page).toHaveURL('/grupos');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(pageTitles.groups);
});

// Erros por campo (T046). O erro precisa estar LIGADO ao campo (é a "descrição acessível" dele, o
// que o leitor de tela anuncia ao focar), e não só em algum lugar da página.
test('cadastro com e-mail já usado mostra o erro junto do campo E-mail', async ({ page }) => {
  const existing = await createTestUser();

  await signUpThroughForm(page, { email: existing.email });

  await expect(page.getByLabel('E-mail', { exact: true })).toHaveAccessibleDescription(
    errorMessages.EMAIL_TAKEN,
  );
});

test('cadastro com nome de usuário inválido mostra o erro junto do campo', async ({ page }) => {
  const { email } = uniqueTestIdentity();

  await signUpThroughForm(page, { email, username: 'bia@souza' });

  // A descrição do campo é a dica + o erro: basta conter o erro.
  await expect(page.getByLabel('Nome de usuário')).toHaveAccessibleDescription(
    new RegExp(escapeRegExp(fieldErrorMessages.username.invalid_format)),
  );
});

test('sair: depois de sair, as páginas logadas voltam a pedir login', async ({ page }) => {
  await openSignedIn(page, await createTestUser());

  await page.getByRole('button', { name: 'Sair' }).click();
  // Espera a saída TERMINAR antes de navegar: sem isto, o goto pode chegar antes de a sessão ser
  // apagada (corrida revelada no controle negativo da T048, com scope 'global').
  await expect(page, 'sair concluído').toHaveURL(/^[^?]*\/entrar/);
  await page.goto('/grupos');

  await expect(page).toHaveURL('/entrar?redirect=%2Fgrupos');
});

// T048: sair DESTE aparelho não depende da rede. Com scope 'local', o supabase-js apaga a sessão do
// aparelho ANTES de avisar o servidor (GoTrueClient._signOut). Este teste protege esse comportamento
// da biblioteca: se uma atualização dela o mudar, ele avisa. A falta de conexão é simulada pelo
// Playwright, que derruba a chamada de logout ao Auth antes de ela sair do navegador.
test('sair sem conexão também sai deste aparelho', async ({ page }) => {
  await openSignedIn(page, await createTestUser());
  await page.route('**/auth/v1/logout**', (route) => route.abort('internetdisconnected'));

  await page.getByRole('button', { name: 'Sair' }).click();

  await expect(page).toHaveURL(/^[^?]*\/entrar/);
});

test.describe('entrar', () => {
  // Nenhum destes testes altera a conta: uma só, criada na preparação, serve aos três.
  let account: TestUser;
  test.beforeAll(async () => {
    account = await createTestUser();
  });

  test('com o nome de usuário e a senha, entra no app', async ({ page }) => {
    await signInThroughForm(page, account.username!, account.password);

    await expect(page).toHaveURL('/grupos');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(pageTitles.groups);
  });

  test('com o e-mail e a senha, entra no app', async ({ page }) => {
    await signInThroughForm(page, account.email, account.password);

    await expect(page).toHaveURL('/grupos');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(pageTitles.groups);
  });

  // T047: o ?redirect= posto pelo RequireSession precisa ser USADO pela página de login.
  test('vindo de uma página logada, volta para ela depois de entrar', async ({ page }) => {
    await page.goto('/grupos/novo');
    await expect(page, 'preparação: barrado e mandado ao login').toHaveURL(
      '/entrar?redirect=%2Fgrupos%2Fnovo',
    );

    await page.getByLabel('E-mail ou nome de usuário').fill(account.email);
    await page.getByLabel('Senha', { exact: true }).fill(account.password);
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page).toHaveURL('/grupos/novo');
  });

  test('com a senha errada, mostra a mensagem genérica e continua em /entrar', async ({ page }) => {
    await signInThroughForm(page, account.username!, 'senha-errada-456');

    await expect(page.getByText(errorMessages.INVALID_CREDENTIALS)).toBeVisible();
    await expect(page).toHaveURL('/entrar');
  });
});

test('recuperar a senha pelo link do e-mail permite entrar com a nova senha', async ({ page }) => {
  const account = await createTestUser();

  // Pede o link a partir da tela de login, como a pessoa faria.
  await page.goto('/entrar');
  await page.getByRole('link', { name: 'Esqueci a senha' }).click();
  await page.getByLabel('E-mail', { exact: true }).fill(account.email);
  await page.getByRole('button', { name: 'Enviar link' }).click();

  // Abre o link que chegou no servidor de e-mail local e define a nova senha.
  await page.goto(await recoveryLinkFor(account.email));
  await page.getByLabel('Nova senha').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(page).toHaveURL('/grupos'); // o link já deixa a pessoa logada

  // Prova de que a senha mudou: sem a sessão do link, entra de novo com a senha NOVA.
  await page.evaluate(() => localStorage.clear());
  await signInThroughForm(page, account.email, NEW_PASSWORD);

  await expect(page).toHaveURL('/grupos');
});

// T048: a tela também não pode revelar se a conta existe ("sucesso aparente", como no adaptador).
test('pedir o link com um e-mail sem conta mostra a confirmação de sempre', async ({ page }) => {
  await page.goto('/recuperar-senha');
  await page.getByLabel('E-mail', { exact: true }).fill(uniqueTestIdentity().email);
  await page.getByRole('button', { name: 'Enviar link' }).click();

  await expect(page.getByRole('status')).toHaveText(forgotPasswordTexts.sent);
});

// T048: quem abre a página sem um link válido (vencido, já usado) é orientado a pedir outro.
test('abrir /redefinir-senha sem um link válido mostra o aviso de link inválido', async ({
  page,
}) => {
  await page.goto('/redefinir-senha');

  await expect(page.getByText(resetPasswordTexts.invalidLink)).toBeVisible();
});

// ---------------------------------------------------------------------------------------------
// Utilitários
// ---------------------------------------------------------------------------------------------

/** Preenche e envia o cadastro. Nome de usuário em branco quando não informado. */
async function signUpThroughForm(page: Page, data: { email: string; username?: string }) {
  await page.goto('/cadastro');
  await page.getByLabel('Nome', { exact: true }).fill('Bia Souza');
  await page.getByLabel('E-mail', { exact: true }).fill(data.email);
  await page.getByLabel('Senha', { exact: true }).fill('senha-teste-123');
  if (data.username !== undefined) await page.getByLabel('Nome de usuário').fill(data.username);
  await page.getByRole('button', { name: 'Criar conta' }).click();
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function signInThroughForm(page: Page, identifier: string, password: string) {
  await page.goto('/entrar');
  await page.getByLabel('E-mail ou nome de usuário').fill(identifier);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

/**
 * Abre o app já logado como `user`, sem passar pelo formulário de login (que tem testes próprios).
 * Copia a sessão que a preparação obteve para o armazenamento do navegador, onde o cliente do
 * Supabase a procura (chave padrão `sb-<primeira parte do endereço>-auth-token`).
 * Se o adaptador da T044 mudar onde guarda a sessão, este utilitário muda junto.
 */
async function openSignedIn(page: Page, user: TestUser) {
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

interface MailpitSearch {
  messages: { ID: string }[];
}
interface MailpitMessage {
  HTML: string;
}

/** Espera o e-mail de recuperação chegar ao Mailpit e devolve o link dele. */
async function recoveryLinkFor(email: string): Promise<string> {
  const query = encodeURIComponent(`to:"${email}"`);
  let messageId: string | undefined;
  await expect
    .poll(
      async () => {
        const response = await fetch(`${MAILPIT_URL}/api/v1/search?query=${query}`);
        const search = (await response.json()) as MailpitSearch;
        messageId = search.messages[0]?.ID;
        return messageId;
      },
      { message: `e-mail de recuperação para ${email}`, timeout: 15_000 },
    )
    .toBeTruthy();

  const response = await fetch(`${MAILPIT_URL}/api/v1/message/${messageId}`);
  const message = (await response.json()) as MailpitMessage;
  // O e-mail tem um único link: o de redefinição. No HTML, "&" vem escrito como "&amp;".
  const href = /href="([^"]+)"/.exec(message.HTML)?.[1];
  if (!href) throw new Error(`O e-mail para ${email} não tem link`);
  return href.replaceAll('&amp;', '&');
}

/** Apaga do Mailpit os e-mails enviados às contas de teste. */
async function deleteTestEmails() {
  const query = encodeURIComponent('to:"@exemplo.com"');
  await fetch(`${MAILPIT_URL}/api/v1/search?query=${query}`, { method: 'DELETE' });
}
