import {
  AuthApiError,
  AuthWeakPasswordError,
  FunctionsHttpError,
  PostgrestError,
} from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { isDomainError } from '@/domain/errors';
import { translateError, translateFunctionsError } from '@/data/supabase/errors';

// Os erros abaixo reproduzem o formato REAL capturado no Supabase local (investigação da T014).

const pgError = (fields: { code: string; message: string; details?: string; hint?: string }) =>
  new PostgrestError({ details: '', hint: '', ...fields });

describe('translateError: Postgres (PostgREST)', () => {
  it('unicidade de e-mail → EMAIL_TAKEN', () => {
    const raw = pgError({
      code: '23505',
      message: 'duplicate key value violates unique constraint "profiles_email_key"',
      details: 'Key (email)=(ana@exemplo.com) already exists.',
    });

    const error = translateError(raw);
    expect(isDomainError(error, 'EMAIL_TAKEN')).toBe(true);
    expect(error.cause).toBe(raw); // o erro original fica guardado para depuração
  });

  it('funciona com o formato REAL da API: objeto simples, não instância de PostgrestError', () => {
    // Capturado do Supabase local na T017: a API devolve um objeto comum, sem classe.
    const real = {
      code: '23505',
      message: 'duplicate key value violates unique constraint "profiles_email_key"',
      details: 'Key (email)=(SONDA.t017@exemplo.com) already exists.',
      hint: null,
    };
    const error = translateError(real);
    expect(isDomainError(error, 'EMAIL_TAKEN')).toBe(true);
    expect(error.cause).toBe(real);

    const rls = {
      code: '42501',
      message: 'new row violates row-level security policy for table "profiles"',
      details: null,
      hint: null,
    };
    expect(isDomainError(translateError(rls), 'FORBIDDEN')).toBe(true);
  });

  it('unicidade de nome de usuário → USERNAME_TAKEN', () => {
    const raw = pgError({
      code: '23505',
      message: 'duplicate key value violates unique constraint "profiles_username_key"',
    });
    expect(isDomainError(translateError(raw), 'USERNAME_TAKEN')).toBe(true);
  });

  it('2º pedido de exclusão pendente para o GRUPO → DELETION_PENDING', () => {
    const raw = pgError({
      code: '23505',
      message:
        'duplicate key value violates unique constraint "deletion_requests_one_pending_group_idx"',
    });
    expect(isDomainError(translateError(raw), 'DELETION_PENDING')).toBe(true);
  });

  it('2º pedido de exclusão pendente para a MODALIDADE → DELETION_PENDING', () => {
    const raw = pgError({
      code: '23505',
      message:
        'duplicate key value violates unique constraint "deletion_requests_one_pending_modality_idx"',
    });
    expect(isDomainError(translateError(raw), 'DELETION_PENDING')).toBe(true);
  });

  it('unicidade em outra restrição NÃO é traduzida (seria um bug, não uma falha prevista)', () => {
    const raw = pgError({
      code: '23505',
      message:
        'duplicate key value violates unique constraint "memberships_group_id_profile_id_key"',
    });
    const error = translateError(raw);
    expect(isDomainError(error)).toBe(false);
    expect(error).toBe(raw);
  });

  it('erro lançado pelas nossas funções SQL com o prefixo "chama:" → o código correspondente', () => {
    // Convenção (T025, RPCs): raise exception 'chama:LAST_ORGANIZER';
    const raw = pgError({ code: 'P0001', message: 'chama:LAST_ORGANIZER' });
    expect(isDomainError(translateError(raw), 'LAST_ORGANIZER')).toBe(true);
  });

  it('erro "chama:" com detalhes em JSON no campo DETAIL', () => {
    // Convenção: raise exception 'chama:SOLE_ORGANIZER' using detail = '{"groups":[...]}';
    const raw = pgError({
      code: 'P0001',
      message: 'chama:SOLE_ORGANIZER',
      details: '{"groups":[{"groupId":"g1","groupName":"Futsal da firma"}]}',
    });
    const error = translateError(raw);
    expect(isDomainError(error, 'SOLE_ORGANIZER') && error.details.groups).toEqual([
      { groupId: 'g1', groupName: 'Futsal da firma' },
    ]);
  });

  it('erro "chama:" malformado (código inexistente ou detalhes inválidos) NÃO é traduzido', () => {
    expect(isDomainError(translateError(pgError({ code: 'P0001', message: 'chama:XYZ' })))).toBe(
      false,
    );
    const badDetails = pgError({
      code: 'P0001',
      message: 'chama:SOLE_ORGANIZER',
      details: 'isto não é JSON',
    });
    expect(isDomainError(translateError(badDetails))).toBe(false);
  });

  it('violação de RLS na escrita (42501) → FORBIDDEN', () => {
    const raw = pgError({
      code: '42501',
      message: 'new row violates row-level security policy for table "groups"',
    });
    expect(isDomainError(translateError(raw), 'FORBIDDEN')).toBe(true);
  });
});

describe('translateError: Auth', () => {
  it('login falhou (senha errada ou e-mail inexistente) → INVALID_CREDENTIALS', () => {
    const raw = new AuthApiError('Invalid login credentials', 400, 'invalid_credentials');
    expect(isDomainError(translateError(raw), 'INVALID_CREDENTIALS')).toBe(true);
  });

  it('e-mail já cadastrado → EMAIL_TAKEN', () => {
    const raw = new AuthApiError('User already registered', 422, 'user_already_exists');
    expect(isDomainError(translateError(raw), 'EMAIL_TAKEN')).toBe(true);
    const raw2 = new AuthApiError('Email address already exists', 422, 'email_exists');
    expect(isDomainError(translateError(raw2), 'EMAIL_TAKEN')).toBe(true);
  });

  it('senha fraca → VALIDATION_FAILED no campo password', () => {
    const raw = new AuthWeakPasswordError('Password should be at least 6 characters.', 422, [
      'length',
    ]);
    const error = translateError(raw);
    expect(isDomainError(error, 'VALIDATION_FAILED') && error.details.issues).toEqual([
      { field: 'password', reason: 'weak' },
    ]);
  });

  it('e-mail com formato inválido (código específico) → VALIDATION_FAILED no campo email', () => {
    const raw = new AuthApiError('Email address is invalid', 400, 'email_address_invalid');
    const error = translateError(raw);
    expect(isDomainError(error, 'VALIDATION_FAILED') && error.details.issues).toEqual([
      { field: 'email', reason: 'invalid' },
    ]);
  });

  it('códigos genéricos ou desconhecidos do Auth NÃO são traduzidos', () => {
    // "validation_failed" é genérico: não diz qual campo. O domínio valida antes (T039).
    const generic = new AuthApiError('Unable to validate email address', 400, 'validation_failed');
    expect(translateError(generic)).toBe(generic);
    const rate = new AuthApiError('Too many requests', 429, 'over_request_rate_limit');
    expect(translateError(rate)).toBe(rate);
  });
});

describe('translateError: o que não é previsto continua como erro inesperado', () => {
  it('um DomainError que já chega pronto passa direto', () => {
    const already = translateError(pgError({ code: 'P0001', message: 'chama:FORBIDDEN' }));
    expect(translateError(already)).toBe(already);
  });

  it('um Error qualquer volta intacto (mesmo objeto, com a pilha original)', () => {
    const network = new TypeError('Failed to fetch');
    expect(translateError(network)).toBe(network);
  });

  it('algo que nem é Error vira um Error, guardando o valor como causa', () => {
    const error = translateError('texto lançado com throw');
    expect(error).toBeInstanceOf(Error);
    expect(isDomainError(error)).toBe(false);
    expect(error.cause).toBe('texto lançado com throw');
  });
});

describe('translateFunctionsError: Edge Functions', () => {
  const httpError = (body: string, status = 400) =>
    new FunctionsHttpError(
      new Response(body, { status, headers: { 'Content-Type': 'application/json' } }),
    );

  it('corpo { code, details } → o DomainError correspondente', async () => {
    const error = await translateFunctionsError(httpError('{"code":"INVALID_CREDENTIALS"}'));
    expect(isDomainError(error, 'INVALID_CREDENTIALS')).toBe(true);
  });

  it('corpo com detalhes (SOLE_ORGANIZER com a lista de grupos)', async () => {
    const body = JSON.stringify({
      code: 'SOLE_ORGANIZER',
      details: { groups: [{ groupId: 'g1', groupName: 'Futsal da firma' }] },
    });
    const error = await translateFunctionsError(httpError(body, 409));
    expect(isDomainError(error, 'SOLE_ORGANIZER') && error.details.groups).toHaveLength(1);
  });

  it('corpo que não é JSON ou não é um erro previsto → erro inesperado', async () => {
    const notJson = httpError('Internal Server Error', 500);
    expect(isDomainError(await translateFunctionsError(notJson))).toBe(false);
    const unknown = httpError('{"code":"NAO_EXISTE"}');
    expect(isDomainError(await translateFunctionsError(unknown))).toBe(false);
  });

  it('erros que não são da Edge Function caem no tradutor geral', async () => {
    const network = new TypeError('Failed to fetch');
    expect(await translateFunctionsError(network)).toBe(network);
  });
});
