// AuthPort com o Supabase (T044). Contrato: src/data/ports.ts e contracts/data-layer.md.
// Testes: tests/integration/auth/signup-login.test.ts (T040) e tests/e2e/account-auth.spec.ts (T041).
//
// Tudo que é detalhe do Supabase fica AQUI: tokens, o formato da sessão, o nome da Edge Function, o
// endereço do link de recuperação. Para fora, só saem `Session` e DomainError.
//
// O cliente chega por uma FUNÇÃO (`getClient`), e não pronto: assim criar as portas não exige a
// configuração do Supabase (o cliente só nasce no primeiro uso). O app passa `getSupabaseClient`;
// os testes de integração passam um cliente próprio, sem sessão guardada em disco.
import type { Session as SupabaseSession } from '@supabase/supabase-js';
import { isAuthApiError } from '@supabase/supabase-js';
import type { AuthPort, Session } from '@/data/ports';
import { DomainError } from '@/domain/errors';
import { validateSignUp } from '@/domain/account/validation';
import type { ChamaSupabaseClient } from './client';
import { translateError, translateFunctionsError } from './errors';

/** Página do app aberta pelo link do e-mail de recuperação (contracts/routes-and-functions.md). */
const RESET_PASSWORD_PATH = '/redefinir-senha';

export function createSupabaseAuth(getClient: () => ChamaSupabaseClient): AuthPort {
  return {
    async signUp(input) {
      // Valida e normaliza aqui também (e não só no formulário): o adaptador garante que nada fora
      // das regras chega ao banco, venha de onde vier.
      const validation = validateSignUp(input);
      if (!validation.success) {
        throw new DomainError('VALIDATION_FAILED', { details: { issues: validation.issues } });
      }
      const { name, email, password, username } = validation.data;
      const client = getClient();

      // Nome de usuário ANTES de criar a conta (T022): se ele já existe, o Auth falharia com um
      // erro genérico, sem dizer o motivo. Perguntando antes, a pessoa recebe USERNAME_TAKEN.
      if (username !== undefined) {
        const { data: available, error } = await client.rpc('username_available', {
          p_username: username,
        });
        if (error) throw translateError(error);
        if (!available) throw new DomainError('USERNAME_TAKEN');
      }

      // O gatilho do banco (0007) cria o perfil a partir destes metadados, na mesma operação.
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: { data: username === undefined ? { name } : { name, username } },
      });
      if (error) throw translateError(error); // e-mail repetido → EMAIL_TAKEN
      if (!data.session) {
        // Só acontece com a confirmação de e-mail ligada, que o MVP não usa (research R7, BL-005).
        throw new Error('signUp: o Auth não devolveu sessão. A confirmação de e-mail está ligada?');
      }
      return toSession(data.session);
    },

    async signIn({ identifier, password }) {
      const client = getClient();
      // A função `login` (T043) aceita e-mail ou nome de usuário e devolve os tokens da sessão.
      const response = await client.functions.invoke<TokenResponse>('login', {
        body: { identifier, password },
      });
      // A biblioteca tipa o erro como `any`; `unknown` obriga a tratá-lo antes de usar.
      const error: unknown = response.error;
      if (error) throw await translateFunctionsError(error); // → INVALID_CREDENTIALS
      const { data } = response;
      if (!data) throw new Error('signIn: a função login não devolveu a sessão.');

      // Entrega os tokens ao cliente: a partir daqui ele guarda, renova e usa a sessão sozinho.
      const { data: established, error: sessionError } = await client.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
      });
      if (sessionError) throw translateError(sessionError);
      if (!established.session) throw new Error('signIn: a sessão não foi criada.');
      return toSession(established.session);
    },

    async signOut() {
      // scope 'local': sai só DESTE aparelho. O padrão do Supabase ('global') derrubaria a pessoa
      // também no celular e no computador.
      const { error } = await getClient().auth.signOut({ scope: 'local' });
      if (error) throw translateError(error);
    },

    async requestPasswordReset(email) {
      const { error } = await getClient().auth.resetPasswordForEmail(email.trim(), {
        redirectTo: new URL(RESET_PASSWORD_PATH, globalThis.location.origin).href,
      });
      // "Sucesso aparente": a tela diz sempre "se houver uma conta, enviamos o link", sem revelar se
      // o e-mail existe. Por isso, recusas do Auth (ex.: limite de envios) são engolidas. Só uma
      // falha de rede segue adiante: aí nada foi enviado, e a pessoa precisa saber para tentar de novo.
      if (error && !isAuthApiError(error)) throw translateError(error);
    },

    async completePasswordReset(newPassword) {
      // Vale para quem abriu o link do e-mail: o cliente já criou a sessão a partir dele.
      const { error } = await getClient().auth.updateUser({ password: newPassword });
      if (error) throw translateError(error); // senha fraca → VALIDATION_FAILED (password, weak)
    },

    async currentSession() {
      const { data, error } = await getClient().auth.getSession();
      if (error) throw translateError(error);
      return data.session ? toSession(data.session) : null;
    },

    onSessionChange(cb) {
      // Avisa login, logout e renovação de token. Também avisa logo ao se inscrever
      // (INITIAL_SESSION) — a loja de sessão (src/app/session/store.ts) lida com isso.
      const { data } = getClient().auth.onAuthStateChange((_event, session) => {
        cb(session ? toSession(session) : null);
      });
      return () => data.subscription.unsubscribe();
    },
  };
}

/** Tokens devolvidos pela função `login` (é a resposta do Auth, repassada). */
interface TokenResponse {
  access_token: string;
  refresh_token: string;
}

function toSession(session: SupabaseSession): Session {
  return { userId: session.user.id, email: session.user.email ?? '' };
}
