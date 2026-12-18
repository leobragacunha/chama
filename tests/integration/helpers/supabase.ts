// T034 — Utilitários dos testes de integração (Vitest + Supabase LOCAL).
//
// Três tipos de cliente, cada um com um papel:
//   serviceClient()  chave SECRETA: ignora o RLS. Só para PREPARAR e LIMPAR dados, nunca para
//                    verificar permissões (ele pode tudo, então não prova nada sobre o RLS).
//   createTestUser() devolve uma conta nova e um cliente LOGADO como ela (chave publicável):
//                    é assim que um usuário real fala com o banco, com o RLS valendo.
//   anonClient()     visitante sem sessão (chave publicável, sem login).
//
// Contas de teste são reconhecidas pelo e-mail `it-<aleatório>@exemplo.com`. A limpeza apaga tudo
// que segue esse padrão, inclusive sobras de uma execução que caiu no meio.
//
// Proteção: tudo aqui RECUSA rodar se a URL não for o Supabase local. A chave secreta apaga dados
// ignorando o RLS; um `.env` apontando para produção não pode virar uma limpeza de produção.
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/data/supabase/database.types';

/** Cliente já com os tipos do banco (gerados por `npm run db:types`), como o do app. */
type SupabaseClient = ReturnType<typeof createClient<Database>>;

// ---------------------------------------------------------------------------------------------
// Configuração
// ---------------------------------------------------------------------------------------------

export interface IntegrationEnv {
  url: string;
  publishableKey: string;
  secretKey: string;
}

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);

/** Lê e valida as variáveis (carregadas de .env.local pelo vitest.config.ts). */
export function readIntegrationEnv(
  env: Record<string, string | undefined> = process.env,
): IntegrationEnv {
  const url = env.VITE_SUPABASE_URL;
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const secretKey = env.SUPABASE_SECRET_KEY;

  const missing = Object.entries({
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    SUPABASE_SECRET_KEY: secretKey,
  })
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length > 0 || !url || !publishableKey || !secretKey) {
    throw new Error(
      `Faltam variáveis para os testes de integração: ${missing.join(', ')}. ` +
        'Veja .env.example e copie os valores de `npx supabase status` para .env.local.',
    );
  }

  if (!LOCAL_HOSTS.has(new URL(url).hostname)) {
    throw new Error(
      'Os testes de integração só rodam contra o Supabase LOCAL (127.0.0.1 ou localhost). ' +
        'A limpeza apaga dados com a chave secreta; nunca aponte para produção.',
    );
  }

  // A mensagem nunca repete a chave (ela não deve aparecer em logs).
  if (!secretKey.startsWith('sb_secret_')) {
    throw new Error(
      'SUPABASE_SECRET_KEY precisa ser a chave secreta local (começa com sb_secret_).',
    );
  }

  return { url, publishableKey, secretKey };
}

// Testes não guardam sessão em disco nem renovam token em segundo plano.
const NO_PERSISTENCE = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
};

let cachedService: SupabaseClient | undefined;

/** Cliente com a chave SECRETA (ignora o RLS). Só para preparar e limpar dados. */
export function serviceClient(): SupabaseClient {
  if (!cachedService) {
    const { url, secretKey } = readIntegrationEnv();
    cachedService = createClient<Database>(url, secretKey, NO_PERSISTENCE);
  }
  return cachedService;
}

/** Visitante sem login (chave publicável). Um cliente novo a cada chamada. */
export function anonClient(): SupabaseClient {
  const { url, publishableKey } = readIntegrationEnv();
  return createClient<Database>(url, publishableKey, NO_PERSISTENCE);
}

// ---------------------------------------------------------------------------------------------
// Contas de teste
// ---------------------------------------------------------------------------------------------

const TEST_EMAIL_PREFIX = 'it-';
const TEST_EMAIL_DOMAIN = '@exemplo.com';
const TEST_PASSWORD = 'senha-teste-123';

export interface TestUser {
  authUserId: string;
  profileId: string;
  email: string;
  username: string | null;
  name: string;
  password: string;
  /** Cliente LOGADO como esta conta: o RLS vale para ele como para um usuário real. */
  client: SupabaseClient;
}

export interface CreateTestUserOptions {
  name?: string;
  /** `null` = conta sem nome de usuário. Padrão: um nome único `it_<aleatório>`. */
  username?: string | null;
  /**
   * `false` = só cria a conta, sem fazer login (o `client` fica SEM sessão). Para contas que só
   * precisam existir como dados (ex.: um ex-membro na lista). O Auth local limita os logins a 30 a
   * cada 5 minutos para a suíte inteira; criar a conta pelo admin não conta. Padrão: `true`.
   */
  signIn?: boolean;
}

/**
 * E-mail e nome de usuário novos, no padrão das contas de teste (a limpeza os reconhece).
 * Para testes que criam a conta por outro caminho, como o cadastro do app (AuthPort.signUp).
 */
export function uniqueTestIdentity(): { suffix: string; email: string; username: string } {
  const suffix = crypto.randomUUID().replaceAll('-', '').slice(0, 10);
  return {
    suffix,
    email: `${TEST_EMAIL_PREFIX}${suffix}${TEST_EMAIL_DOMAIN}`,
    username: `it_${suffix}`,
  };
}

/**
 * Cria uma conta de teste pelo Auth (o gatilho da T022 cria o perfil, como no cadastro real)
 * e devolve um cliente já logado como ela.
 */
export async function createTestUser(options: CreateTestUserOptions = {}): Promise<TestUser> {
  const identity = uniqueTestIdentity();
  const { suffix, email } = identity;
  const name = options.name ?? `Teste ${suffix}`;
  const username = options.username === undefined ? identity.username : options.username;

  const admin = serviceClient();
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password: TEST_PASSWORD,
    email_confirm: true,
    user_metadata: username === null ? { name } : { name, username },
  });
  if (createError) {
    throw new Error(`createTestUser: falha ao criar a conta: ${createError.message}`);
  }
  const authUserId = created.user.id;

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id')
    .eq('auth_user_id', authUserId)
    .single<{ id: string }>();
  if (profileError) {
    throw new Error(`createTestUser: perfil não foi criado: ${profileError.message}`);
  }

  const client = anonClient();
  if (options.signIn !== false) {
    const { error: signInError } = await client.auth.signInWithPassword({
      email,
      password: TEST_PASSWORD,
    });
    if (signInError) throw new Error(`createTestUser: falha no login: ${signInError.message}`);
  }

  return {
    authUserId,
    profileId: profile.id,
    email,
    username,
    name,
    password: TEST_PASSWORD,
    client,
  };
}

// ---------------------------------------------------------------------------------------------
// Modalidades de teste (catálogo)
// ---------------------------------------------------------------------------------------------

/** Modalidades de teste são reconhecidas pela chave `it_<aleatório>` (a limpeza as apaga). */
const TEST_MODALITY_KEY_PREFIX = 'it_';

export interface TestModality {
  id: string;
  key: string;
}

/**
 * Cria uma modalidade no catálogo (cliente de serviço), com a MESMA configuração padrão do futsal
 * (assim a configuração é válida e o único diferencial é o que o teste escolher, como
 * `isAvailable: false`).
 */
export async function createTestModality(options: { isAvailable: boolean }): Promise<TestModality> {
  const admin = serviceClient();
  const { data: futsal, error: futsalError } = await admin
    .from('modalities')
    .select('default_config')
    .eq('key', 'futsal')
    .single();
  if (futsalError) {
    throw new Error(`createTestModality: futsal não está no catálogo: ${futsalError.message}`);
  }

  const key = `${TEST_MODALITY_KEY_PREFIX}${crypto.randomUUID().replaceAll('-', '').slice(0, 10)}`;
  const { data, error } = await admin
    .from('modalities')
    .insert({
      key,
      name: `Modalidade de teste ${key}`,
      default_config: futsal.default_config,
      is_available: options.isAvailable,
    })
    .select('id, key')
    .single();
  if (error) throw new Error(`createTestModality: falha ao criar: ${error.message}`);
  return data;
}

// ---------------------------------------------------------------------------------------------
// Limpeza
// ---------------------------------------------------------------------------------------------

function isTestEmail(email: string | null | undefined): boolean {
  return !!email && email.startsWith(TEST_EMAIL_PREFIX) && email.endsWith(TEST_EMAIL_DOMAIN);
}

/**
 * Apaga TUDO que as contas de teste deixaram. A ordem importa, porque o banco não deixa apagar um
 * perfil que ainda é referenciado (chaves estrangeiras sem cascata):
 *   1. grupos criados por contas de teste (a cascata leva membros, notas, convites e pedidos);
 *   2. modalidades de teste do catálogo (só depois dos grupos, que podem usá-las);
 *   3. perfis das contas de teste;
 *   4. contas do Auth.
 * Se um teste deixar uma conta de teste dentro de um grupo que NÃO é de teste, o passo 2 falha com
 * erro explícito, em vez de deixar sujeira escondida.
 */
export async function cleanupTestData(): Promise<void> {
  const admin = serviceClient();

  const { data: listed, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (listError) throw new Error(`cleanupTestData: falha ao listar contas: ${listError.message}`);
  const authUserIds = listed.users.filter((user) => isTestEmail(user.email)).map((user) => user.id);

  const { data: profiles, error: profilesError } = await admin
    .from('profiles')
    .select('id')
    .like('email', `${TEST_EMAIL_PREFIX}%${TEST_EMAIL_DOMAIN}`)
    .overrideTypes<{ id: string }[], { merge: false }>();
  if (profilesError) {
    throw new Error(`cleanupTestData: falha ao listar perfis: ${profilesError.message}`);
  }
  const profileIds = profiles.map((profile) => profile.id);

  if (profileIds.length > 0) {
    const groups = await admin.from('groups').delete().in('created_by', profileIds);
    if (groups.error) {
      throw new Error(`cleanupTestData: falha ao apagar grupos: ${groups.error.message}`);
    }
  }

  const modalities = await admin
    .from('modalities')
    .delete()
    // No LIKE, "_" é curinga de UM caractere: escapado, casa só com o "_" literal de "it_".
    .like('key', `${TEST_MODALITY_KEY_PREFIX.replaceAll('_', '\\_')}%`);
  if (modalities.error) {
    throw new Error(`cleanupTestData: falha ao apagar modalidades: ${modalities.error.message}`);
  }

  if (profileIds.length > 0) {
    const removed = await admin.from('profiles').delete().in('id', profileIds);
    if (removed.error) {
      throw new Error(
        `cleanupTestData: falha ao apagar perfis (algum teste deixou dados fora dos grupos de ` +
          `teste?): ${removed.error.message}`,
      );
    }
  }

  for (const id of authUserIds) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw new Error(`cleanupTestData: falha ao apagar a conta ${id}: ${error.message}`);
  }
}
