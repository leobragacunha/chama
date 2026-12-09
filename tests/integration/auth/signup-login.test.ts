// T040 — Testes de integração do cadastro e do login (escritos ANTES do código: falham até a T043/T044).
// Referências: FR-001 a FR-004, research R6, contracts/data-layer.md, contracts/routes-and-functions.md.
//
// O que está sendo testado: o ADAPTADOR AuthPort (src/data/supabase/auth.ts, T044) falando com o
// Supabase LOCAL de verdade (Auth, gatilho de perfil, RPC username_available e a Edge Function
// `login`, T043). Os códigos EMAIL_TAKEN, USERNAME_TAKEN e INVALID_CREDENTIALS são do domínio: quem
// os produz é o adaptador, por isso os testes passam por ele, como o app vai passar.
//
// Contrato esperado da T044:
//   createSupabaseAuth(() => client) → AuthPort   (recebe uma FUNÇÃO que entrega o cliente: o app
//                                                  passa getSupabaseClient; os testes, um cliente
//                                                  sem sessão guardada em disco)
//
// Exceção: o "idêntico" do FR-004 é conferido DIRETO na função `login` (status e corpo da resposta
// HTTP). Quem tenta descobrir contas chama a função sem passar pelo app; é ali que a resposta não
// pode revelar se o usuário existe.
//
// Preparação: o limite local do Auth é de 30 cadastros/logins a cada 5 min por IP
// (supabase/config.jsonc, auth.rate_limit.sign_in_sign_ups). As contas que nenhum teste altera — a
// "já existente" dos conflitos e a dos logins — são criadas UMA vez por grupo, no beforeAll. Cada
// teste continua independente: os dados vêm da preparação, nunca de outro caso.
import { FunctionsHttpError } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSupabaseAuth } from '@/data/supabase/auth';
import {
  anonClient,
  cleanupTestData,
  createTestUser,
  serviceClient,
  uniqueTestIdentity,
  type TestUser,
} from '../helpers/supabase';

afterAll(cleanupTestData);

const PASSWORD = 'senha-teste-123';
const WRONG_PASSWORD = 'senha-errada-456';

/** Um adaptador novo, com um cliente novo (sem sessão de outro teste). */
function newAuth() {
  const client = anonClient();
  return createSupabaseAuth(() => client);
}

/** Lê o perfil criado para uma conta do Auth (cliente de serviço: só para conferir). */
async function profileOf(authUserId: string) {
  const { data, error } = await serviceClient()
    .from('profiles')
    .select('name, email, username')
    .eq('auth_user_id', authUserId)
    .single();
  if (error) throw new Error(`Perfil não encontrado: ${error.message}`);
  return data;
}

/**
 * Chama a função `login` direto e devolve a resposta de erro crua (status e corpo em texto).
 *
 * Antes de devolver, confere que é MESMO uma recusa de login ({ code: "INVALID_CREDENTIALS" }).
 * Sem isso, duas respostas "404 função não encontrada" seriam iguais entre si, e o teste de
 * resposta idêntica passaria sem a função existir (um falso verde).
 */
async function rawLoginFailure(identifier: string, password: string) {
  const result = await anonClient().functions.invoke('login', {
    body: { identifier, password },
  });
  const error: unknown = result.error;
  if (!(error instanceof FunctionsHttpError)) {
    throw new Error(`Esperava uma resposta de erro HTTP da função login, veio: ${String(error)}`);
  }
  const response = error.context as Response;
  const body = await response.text();
  if (!body.includes('"INVALID_CREDENTIALS"')) {
    throw new Error(`A função login não respondeu INVALID_CREDENTIALS: ${response.status} ${body}`);
  }
  return { status: response.status, body };
}

describe('cadastro (AuthPort.signUp)', () => {
  it('cria o perfil com o nome, o e-mail e o nome de usuário informados', async () => {
    const { email, username } = uniqueTestIdentity();
    const session = await newAuth().signUp({
      name: 'Bia Souza',
      email,
      password: PASSWORD,
      username,
    });

    expect(await profileOf(session.userId)).toEqual({ name: 'Bia Souza', email, username });
  });

  it('cria o perfil sem nome de usuário quando ele não é informado', async () => {
    const { email } = uniqueTestIdentity();
    const session = await newAuth().signUp({ name: 'Bia Souza', email, password: PASSWORD });

    expect((await profileOf(session.userId)).username).toBeNull();
  });

  it('devolve a sessão da conta criada (a pessoa já entra logada)', async () => {
    const { email, username } = uniqueTestIdentity();
    const session = await newAuth().signUp({
      name: 'Bia Souza',
      email,
      password: PASSWORD,
      username,
    });

    expect(session.email).toBe(email);
  });
});

describe('cadastro — e-mail e nome de usuário únicos (FR-002)', () => {
  let existing: TestUser;
  beforeAll(async () => {
    existing = await createTestUser();
  });

  it('recusa e-mail já usado, com EMAIL_TAKEN', async () => {
    const signUp = newAuth().signUp({ name: 'Outra', email: existing.email, password: PASSWORD });

    await expect(signUp).rejects.toMatchObject({ name: 'DomainError', code: 'EMAIL_TAKEN' });
  });

  it('recusa o mesmo e-mail escrito com maiúsculas, com EMAIL_TAKEN', async () => {
    const email = existing.email.toUpperCase();
    const signUp = newAuth().signUp({ name: 'Outra', email, password: PASSWORD });

    await expect(signUp).rejects.toMatchObject({ name: 'DomainError', code: 'EMAIL_TAKEN' });
  });

  it('recusa nome de usuário já usado, com USERNAME_TAKEN', async () => {
    const { email } = uniqueTestIdentity();
    const username = existing.username!;
    const signUp = newAuth().signUp({ name: 'Outra', email, password: PASSWORD, username });

    await expect(signUp).rejects.toMatchObject({ name: 'DomainError', code: 'USERNAME_TAKEN' });
  });

  it('recusa o mesmo nome de usuário escrito com maiúsculas, com USERNAME_TAKEN', async () => {
    const { email } = uniqueTestIdentity();
    const username = existing.username!.toUpperCase();
    const signUp = newAuth().signUp({ name: 'Outra', email, password: PASSWORD, username });

    await expect(signUp).rejects.toMatchObject({ name: 'DomainError', code: 'USERNAME_TAKEN' });
  });
});

describe('login (AuthPort.signIn, pela função login)', () => {
  let account: TestUser;
  beforeAll(async () => {
    account = await createTestUser();
  });

  it('entra com o e-mail e a senha', async () => {
    const session = await newAuth().signIn({
      identifier: account.email,
      password: account.password,
    });

    expect(session.userId).toBe(account.authUserId);
  });

  it('entra com o nome de usuário e a senha', async () => {
    const session = await newAuth().signIn({
      identifier: account.username!,
      password: account.password,
    });

    expect(session.userId).toBe(account.authUserId);
  });

  it('recusa senha errada, com INVALID_CREDENTIALS', async () => {
    const signIn = newAuth().signIn({ identifier: account.username!, password: WRONG_PASSWORD });

    await expect(signIn).rejects.toMatchObject({
      name: 'DomainError',
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('recusa nome de usuário inexistente, com INVALID_CREDENTIALS', async () => {
    const { username } = uniqueTestIdentity(); // nunca cadastrado
    const signIn = newAuth().signIn({ identifier: username, password: PASSWORD });

    await expect(signIn).rejects.toMatchObject({
      name: 'DomainError',
      code: 'INVALID_CREDENTIALS',
    });
  });
});

// FR-004: a resposta não pode revelar o que está errado. Se "usuário não existe" e "senha errada"
// diferissem em qualquer detalhe (status, texto, campos), dava para descobrir quem tem conta.
describe('login — mesma resposta para usuário inexistente e senha errada (FR-004)', () => {
  let account: TestUser;
  beforeAll(async () => {
    account = await createTestUser();
  });

  it('nome de usuário inexistente responde igual a senha errada (status e corpo)', async () => {
    const wrongPassword = await rawLoginFailure(account.username!, WRONG_PASSWORD);
    const unknownUser = await rawLoginFailure(uniqueTestIdentity().username, WRONG_PASSWORD);

    expect(unknownUser).toEqual(wrongPassword);
  });

  it('e-mail inexistente responde igual a senha errada (status e corpo)', async () => {
    const wrongPassword = await rawLoginFailure(account.email, WRONG_PASSWORD);
    const unknownUser = await rawLoginFailure(uniqueTestIdentity().email, WRONG_PASSWORD);

    expect(unknownUser).toEqual(wrongPassword);
  });
});
