// Cliente Supabase do app (T013).
//
// Este é o ÚNICO ponto que cria a conexão com o Supabase; só os arquivos de src/data/supabase/
// podem importá-lo (regra de lint da T004). O resto do app fala com as portas (src/data/ports.ts).
//
// Configuração: VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY (modelo em .env.example,
// valores em .env.local). A configuração é validada antes de criar o cliente, para que um erro de
// configuração apareça na hora, com uma mensagem que diz o que corrigir.
import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

export interface SupabaseConfig {
  url: string;
  publishableKey: string;
}

type EnvLike = Partial<Record<'VITE_SUPABASE_URL' | 'VITE_SUPABASE_PUBLISHABLE_KEY', string>>;

const HOW_TO_FIX =
  'Copie .env.example para .env.local e preencha com os valores de `npx supabase status`.';

/**
 * Lê e valida a configuração. Lança Error (não DomainError: isto é erro de configuração do
 * desenvolvedor, não uma falha prevista do usuário). As mensagens nunca repetem o valor da chave.
 */
export function readSupabaseConfig(env: EnvLike): SupabaseConfig {
  const url = env.VITE_SUPABASE_URL?.trim();
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url) {
    throw new Error(`Variável VITE_SUPABASE_URL não definida. ${HOW_TO_FIX}`);
  }
  if (!URL.canParse(url) || !/^https?:$/.test(new URL(url).protocol)) {
    throw new Error(
      `VITE_SUPABASE_URL inválida: use um endereço completo, como http://127.0.0.1:54321.`,
    );
  }

  if (!publishableKey) {
    throw new Error(`Variável VITE_SUPABASE_PUBLISHABLE_KEY não definida. ${HOW_TO_FIX}`);
  }
  // Segurança: tudo que começa com VITE_ vai para o navegador de qualquer usuário. A chave secreta
  // ignora as regras de acesso (RLS) e nunca pode estar aqui.
  if (publishableKey.startsWith('sb_secret_')) {
    throw new Error(
      'VITE_SUPABASE_PUBLISHABLE_KEY contém a chave SECRETA (sb_secret_...). Ela nunca pode ir ' +
        'para o navegador: use a chave publicável (sb_publishable_...) e troque a chave secreta ' +
        'se ela já foi exposta.',
    );
  }
  // Só o formato novo e inconfundível: as chaves antigas (eyJ...) não distinguem pública de secreta.
  if (!publishableKey.startsWith('sb_publishable_')) {
    throw new Error(
      'VITE_SUPABASE_PUBLISHABLE_KEY deve ser a chave publicável, que começa com sb_publishable_.',
    );
  }

  return { url, publishableKey };
}

/** Cria um cliente novo. Não faz nenhuma chamada de rede ao ser criado. */
export function createSupabaseClient(config: SupabaseConfig) {
  return createClient<Database>(config.url, config.publishableKey, {
    auth: {
      // Mantém a pessoa logada entre aberturas do app (sessão guardada no navegador).
      persistSession: true,
      autoRefreshToken: true,
      // Necessário para o link do e-mail de recuperação de senha (/redefinir-senha) funcionar.
      detectSessionInUrl: true,
    },
  });
}

/**
 * Tipo do cliente, deduzido do próprio `createClient`, já com os tipos do banco (`Database`).
 * database.types.ts é GERADO a partir do banco local: rode `npm run db:types` após cada migração.
 * Os tipos descrevem a FORMA das tabelas, não as permissões: `profiles.email` aparece no tipo, mas
 * o usuário logado não pode lê-la (grant por coluna, T024). Nunca use `select('*')` em profiles.
 */
export type ChamaSupabaseClient = ReturnType<typeof createSupabaseClient>;

let client: ChamaSupabaseClient | undefined;

/**
 * Cliente único do app, criado na primeira vez que alguém precisa dele (e não ao importar o
 * arquivo). Assim, importar este módulo em testes não exige variáveis de ambiente.
 */
export function getSupabaseClient(): ChamaSupabaseClient {
  client ??= createSupabaseClient(readSupabaseConfig(import.meta.env));
  return client;
}
