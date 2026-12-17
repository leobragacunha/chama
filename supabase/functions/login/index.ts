// Edge Function `login` (T043) — entrar com e-mail OU nome de usuário + senha.
// Referências: FR-003, FR-004, research R6, spike-notes item (b), contracts/routes-and-functions.md.
// Testes: tests/integration/auth/signup-login.test.ts (T040).
//
// Por que existe: o Auth do Supabase só aceita e-mail. Para entrar com o nome de usuário, alguém
// precisa descobrir o e-mail dele — e isso só pode acontecer AQUI, no servidor. Uma consulta
// pública "nome de usuário → e-mail" deixaria qualquer pessoa descobrir o e-mail de outras.
//
// Fluxo:
//   1. lê { identifier, password };
//   2. se o identificador tem "@", é o e-mail; senão, procura o e-mail pelo nome de usuário;
//   3. pede o login ao Auth com a chave SECRETA (que só existe no servidor) e o cabeçalho
//      Sb-Forwarded-For com o IP de quem chamou: assim o limite de tentativas do Auth conta por
//      pessoa, e não pelo IP desta função (que é o mesmo para todo mundo);
//   4. devolve a sessão que o Auth criou.
//
// Qualquer falha responde EXATAMENTE a mesma coisa (FR-004): 401 + {"code":"INVALID_CREDENTIALS"},
// no formato de erro que o app entende (convenção 3 de src/data/supabase/errors.ts). Se "usuário
// não existe" e "senha errada" diferissem em qualquer detalhe, dava para descobrir quem tem conta.
//
// Este arquivo roda no Deno (servidor do Supabase), não no navegador nem no Node: por isso usa
// `Deno.env` e `fetch` direto, sem bibliotecas.

/** Resposta única para toda falha. Montada uma vez: todas as falhas devolvem os mesmos bytes. */
const FAILURE_BODY = JSON.stringify({ code: 'INVALID_CREDENTIALS' });

/**
 * E-mail que nunca existe (o domínio `.invalid` é reservado e não pode ser registrado). Quando o
 * nome de usuário não é encontrado, ainda assim pedimos o login ao Auth com este e-mail: os dois
 * caminhos fazem o mesmo trabalho (mesma demora) e contam igual no limite de tentativas.
 */
const NO_ACCOUNT_EMAIL = 'nao-existe@login.invalid';

// O app chama esta função do navegador, de outro endereço (o do app): sem estes cabeçalhos
// (CORS), o navegador bloquearia a resposta.
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });

  try {
    const credentials = await readCredentials(request);
    if (!credentials) return failure();

    const email = credentials.identifier.includes('@')
      ? credentials.identifier
      : ((await emailForUsername(credentials.identifier)) ?? NO_ACCOUNT_EMAIL);

    const session = await signInWithPassword(email, credentials.password, clientIp(request));
    return session ? json(200, session) : failure();
  } catch (error) {
    // Falha inesperada (banco fora do ar, configuração errada): registra para quem mantém o
    // sistema, mas responde igual a uma credencial errada. Nunca registra a senha.
    console.error('login: falha inesperada', error instanceof Error ? error.message : error);
    return failure();
  }
});

// ---------------------------------------------------------------------------------------------

interface Credentials {
  identifier: string;
  password: string;
}

async function readCredentials(request: Request): Promise<Credentials | null> {
  if (request.method !== 'POST') return null;
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null) return null;

  const { identifier, password } = body as Record<string, unknown>;
  if (typeof identifier !== 'string' || typeof password !== 'string') return null;
  const trimmed = identifier.trim();
  if (trimmed === '' || password === '') return null;
  return { identifier: trimmed, password };
}

/**
 * E-mail da conta ATIVA com este nome de usuário, ou null. A coluna é citext: a comparação não
 * diferencia maiúsculas. Usa a chave secreta porque `profiles.email` não é exposta pela API (T024).
 */
async function emailForUsername(username: string): Promise<string | null> {
  const params = new URLSearchParams({
    select: 'email',
    username: `eq.${username}`,
    deleted_at: 'is.null',
    limit: '1',
  });
  const response = await fetch(`${env('SUPABASE_URL')}/rest/v1/profiles?${params}`, {
    headers: { apikey: secretKey(), Authorization: `Bearer ${secretKey()}` },
  });
  if (!response.ok) throw new Error(`consulta do nome de usuário: HTTP ${response.status}`);

  const rows = (await response.json()) as { email: string | null }[];
  return rows[0]?.email ?? null;
}

/** Pede o login ao Auth. Devolve a sessão, ou null se a credencial for recusada. */
async function signInWithPassword(email: string, password: string, ip: string | null) {
  const headers: Record<string, string> = {
    apikey: secretKey(),
    'Content-Type': 'application/json',
  };
  // Aceito pelo Auth só junto com a chave secreta (spike-notes, item b).
  if (ip) headers['Sb-Forwarded-For'] = ip;

  const response = await fetch(`${env('SUPABASE_URL')}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ email, password }),
  });
  if (response.ok) return (await response.json()) as Record<string, unknown>;

  // 400 = credencial recusada (senha errada ou e-mail inexistente): é o caminho esperado.
  // Qualquer outro status (ex.: 429, limite de tentativas) é registrado para quem mantém o sistema.
  if (response.status !== 400) console.error(`login: Auth respondeu HTTP ${response.status}`);
  return null;
}

/** IP de quem chamou: o primeiro endereço de X-Forwarded-For, preenchido pelo gateway. */
function clientIp(request: Request): string | null {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null;
}

function failure(): Response {
  return new Response(FAILURE_BODY, {
    status: 401,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`variável de ambiente ausente: ${name}`);
  return value;
}

/**
 * Chave secreta do projeto. O Supabase entrega as chaves novas em SUPABASE_SECRET_KEYS (JSON com
 * a chave "default"); a variável antiga SUPABASE_SERVICE_ROLE_KEY fica como alternativa.
 */
function secretKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>;
    if (parsed.default) return parsed.default;
  }
  return env('SUPABASE_SERVICE_ROLE_KEY');
}
