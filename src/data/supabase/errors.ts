// Tradutor de erros do Supabase → DomainError (T014, contracts/data-layer.md).
//
// Todo método do adaptador Supabase passa os erros por aqui antes de devolvê-los:
//     if (error) throw translateError(error);
//     if (error) throw await translateFunctionsError(error);   // chamadas de Edge Function
//
// Regra de ouro: só vira DomainError o que é uma FALHA PREVISTA e reconhecida com certeza.
// Todo o resto (bugs, queda de rede, erro desconhecido) volta como está, para aparecer como
// "algo deu errado" e não ser escondido atrás de um código que não corresponde.
//
// CONVENÇÕES que as migrações e Edge Functions DEVEM seguir para seus erros serem reconhecidos:
//   1. Funções SQL (gatilhos e RPCs): lançar a mensagem "chama:<CÓDIGO>" e, se o código tiver
//      detalhes, mandá-los em JSON no DETAIL:
//          raise exception 'chama:LAST_ORGANIZER';
//          raise exception 'chama:SOLE_ORGANIZER' using detail = json_build_object(...)::text;
//   2. Restrições de unicidade: usar os nomes padrão do Postgres listados em UNIQUE_CONSTRAINTS
//      (ex.: profiles_email_key, gerado por `email citext unique` na tabela profiles).
//   3. Edge Functions: responder com status 4xx e corpo JSON { "code": "<CÓDIGO>", "details"?: ... }.
import {
  FunctionsHttpError,
  PostgrestError,
  isAuthError,
  isAuthWeakPasswordError,
} from '@supabase/supabase-js';
import {
  DomainError,
  domainErrorFromPayload,
  isDomainError,
  type DomainErrorCode,
} from '@/domain/errors';

/** Prefixo das mensagens de erro lançadas pelas nossas funções SQL (convenção 1). */
export const SQL_ERROR_PREFIX = 'chama:';

/** Restrições de unicidade que representam falhas previstas (convenção 2). */
const UNIQUE_CONSTRAINTS: Readonly<Record<string, DomainErrorCode>> = {
  profiles_email_key: 'EMAIL_TAKEN',
  profiles_username_key: 'USERNAME_TAKEN',
  // Índices únicos parciais "um pedido pendente por alvo" (0005_invites_deletions.sql). Barram dois
  // organizadores pedindo a mesma exclusão ao mesmo tempo.
  deletion_requests_one_pending_group_idx: 'DELETION_PENDING',
  deletion_requests_one_pending_modality_idx: 'DELETION_PENDING',
};

// Códigos do Postgres (SQLSTATE) usados aqui.
const PG_UNIQUE_VIOLATION = '23505';
const PG_RAISE_EXCEPTION = 'P0001';
const PG_INSUFFICIENT_PRIVILEGE = '42501'; // inclui violação de RLS na escrita

/**
 * Traduz qualquer erro vindo do Supabase. Devolve um DomainError quando reconhece uma falha
 * prevista; caso contrário, devolve o próprio erro (ou um Error que o embrulha, se não for Error).
 */
export function translateError(error: unknown): Error {
  if (isDomainError(error)) return error;

  // Auth primeiro: os erros do Auth também têm `code`, mas com outro significado.
  if (isAuthError(error)) return translateAuthError(error) ?? error;

  if (isPostgrestLike(error)) {
    return translatePostgresError(error) ?? asError(error, error.message);
  }

  return asError(error, 'Unexpected non-Error value thrown');
}

/**
 * Traduz o erro de uma chamada `supabase.functions.invoke(...)`. É assíncrona porque o código do
 * erro está no CORPO da resposta HTTP, que precisa ser lido (convenção 3).
 */
export async function translateFunctionsError(error: unknown): Promise<Error> {
  if (error instanceof FunctionsHttpError && error.context instanceof Response) {
    const body: unknown = await error.context
      .clone()
      .json()
      .catch(() => null); // corpo que não é JSON (ex.: erro 500 genérico)
    return domainErrorFromPayload(body, error) ?? error;
  }
  return translateError(error);
}

// ---------------------------------------------------------------------------------------------

function translateAuthError(error: { code?: string | undefined }): DomainError | null {
  // Fraca: também identificada pela classe específica, além do código.
  if (isAuthWeakPasswordError(error) || error.code === 'weak_password') {
    return new DomainError('VALIDATION_FAILED', {
      details: { issues: [{ field: 'password', reason: 'weak' }] },
      cause: error,
    });
  }

  switch (error.code) {
    case 'invalid_credentials': // senha errada OU e-mail inexistente: mesma resposta (FR-004)
      return new DomainError('INVALID_CREDENTIALS', { cause: error });
    case 'user_already_exists':
    case 'email_exists':
      return new DomainError('EMAIL_TAKEN', { cause: error });
    case 'email_address_invalid':
      return new DomainError('VALIDATION_FAILED', {
        details: { issues: [{ field: 'email', reason: 'invalid' }] },
        cause: error,
      });
    default:
      // Inclui "validation_failed" (genérico, não diz o campo) e limites de tentativas.
      return null;
  }
}

function translatePostgresError(error: PostgrestLike): DomainError | null {
  switch (error.code) {
    case PG_UNIQUE_VIOLATION: {
      const constraint = /unique constraint "([^"]+)"/.exec(error.message)?.[1];
      const code = constraint ? UNIQUE_CONSTRAINTS[constraint] : undefined;
      // Nenhum dos códigos mapeados aqui tem detalhes.
      return code ? domainErrorFromPayload({ code }, error) : null;
    }
    case PG_RAISE_EXCEPTION: {
      if (!error.message.startsWith(SQL_ERROR_PREFIX)) return null;
      const code = error.message.slice(SQL_ERROR_PREFIX.length).trim();
      const details = parseJson(error.details);
      if (details === INVALID_JSON) return null;
      return domainErrorFromPayload({ code, details }, error);
    }
    case PG_INSUFFICIENT_PRIVILEGE:
      return new DomainError('FORBIDDEN', { cause: error });
    default:
      return null;
  }
}

interface PostgrestLike {
  code: string;
  message: string;
  details?: string | null;
}

/** Erro do PostgREST: instância de PostgrestError ou objeto com o mesmo formato. */
function isPostgrestLike(value: unknown): value is PostgrestLike {
  if (value instanceof PostgrestError) return true;
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.code === 'string' && typeof v.message === 'string' && 'details' in v;
}

const INVALID_JSON = Symbol('invalid-json');

/** Texto vazio → sem detalhes; JSON válido → objeto; qualquer outra coisa → INVALID_JSON. */
function parseJson(text: string | null | undefined): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return INVALID_JSON;
  }
}

/** Garante um Error de verdade, preservando o original como `cause`. */
function asError(value: unknown, message: string): Error {
  return value instanceof Error ? value : new Error(message, { cause: value });
}
