// T046 — Como um erro vira mensagem no formulário (escrito ANTES do código: falha até o módulo existir).
//
// Regra testada: um erro com CAMPO conhecido aparece junto daquele campo; qualquer outro vira a
// mensagem geral do formulário. Lógica pura, sem tela: serve ao cadastro (T046) e, depois, ao login
// e à redefinição de senha (T047/T048).
import { describe, expect, it } from 'vitest';
import { fieldErrorMessage, formFeedback } from '@/app/forms/form-feedback';
import { DomainError } from '@/domain/errors';
import {
  errorMessages,
  fieldErrorMessages,
  FALLBACK_FIELD_ERROR,
  groupFieldErrorMessages,
  UNEXPECTED_ERROR_MESSAGE,
} from '@/app/strings/pt-BR';

const SIGN_UP_FIELDS = ['name', 'email', 'password', 'username'] as const;
const GROUP_FIELDS = ['name', 'description', 'modalityId'] as const;

describe('formFeedback — erros com campo próprio', () => {
  it('EMAIL_TAKEN aparece no campo de e-mail', () => {
    const feedback = formFeedback(new DomainError('EMAIL_TAKEN'), SIGN_UP_FIELDS);

    expect(feedback).toEqual({
      fieldErrors: { email: errorMessages.EMAIL_TAKEN },
      formError: null,
    });
  });

  it('USERNAME_TAKEN aparece no campo de nome de usuário', () => {
    const feedback = formFeedback(new DomainError('USERNAME_TAKEN'), SIGN_UP_FIELDS);

    expect(feedback).toEqual({
      fieldErrors: { username: errorMessages.USERNAME_TAKEN },
      formError: null,
    });
  });

  it('EMAIL_TAKEN num formulário sem campo de e-mail vira a mensagem geral', () => {
    const feedback = formFeedback(new DomainError('EMAIL_TAKEN'), ['password'] as const);

    expect(feedback).toEqual({ fieldErrors: {}, formError: errorMessages.EMAIL_TAKEN });
  });
});

describe('formFeedback — VALIDATION_FAILED', () => {
  it('cada problema aparece no próprio campo, com a mensagem do motivo', () => {
    const error = new DomainError('VALIDATION_FAILED', {
      details: { issues: [{ field: 'password', reason: 'weak' }] },
    });

    expect(formFeedback(error, SIGN_UP_FIELDS)).toEqual({
      fieldErrors: { password: fieldErrorMessages.password.weak },
      formError: null,
    });
  });

  it('problema num campo que o formulário não tem vira a mensagem geral', () => {
    const error = new DomainError('VALIDATION_FAILED', {
      details: { issues: [{ field: 'phone', reason: 'required' }] },
    });

    expect(formFeedback(error, SIGN_UP_FIELDS)).toEqual({
      fieldErrors: {},
      formError: errorMessages.VALIDATION_FAILED,
    });
  });
});

describe('formFeedback — erros sem campo', () => {
  it('INVALID_CREDENTIALS vira a mensagem geral', () => {
    const feedback = formFeedback(new DomainError('INVALID_CREDENTIALS'), SIGN_UP_FIELDS);

    expect(feedback).toEqual({ fieldErrors: {}, formError: errorMessages.INVALID_CREDENTIALS });
  });

  it('erro inesperado vira a mensagem genérica, sem o texto técnico', () => {
    const feedback = formFeedback(new Error('fetch failed: ECONNREFUSED'), SIGN_UP_FIELDS);

    expect(feedback).toEqual({ fieldErrors: {}, formError: UNEXPECTED_ERROR_MESSAGE });
  });
});

// T055: o mesmo nome de campo pode ter regras diferentes em cada formulário (o "nome" da pessoa vai
// até 80 caracteres; o do grupo, até 60). Cada formulário pode informar a PRÓPRIA tabela de mensagens.
describe('formFeedback — tabela de mensagens do formulário', () => {
  it('com a tabela do formulário, o problema usa a mensagem dela', () => {
    const error = new DomainError('VALIDATION_FAILED', {
      details: { issues: [{ field: 'name', reason: 'too_long' }] },
    });

    expect(formFeedback(error, GROUP_FIELDS, groupFieldErrorMessages)).toEqual({
      fieldErrors: { name: groupFieldErrorMessages.name.too_long },
      formError: null,
    });
  });
});

describe('fieldErrorMessage', () => {
  it('usa a mensagem do campo para o motivo', () => {
    expect(fieldErrorMessage('username', 'too_short')).toBe(fieldErrorMessages.username.too_short);
  });

  it('com a tabela do formulário, usa a mensagem dela e não a da tabela padrão', () => {
    expect(fieldErrorMessage('name', 'too_long', groupFieldErrorMessages)).toBe(
      groupFieldErrorMessages.name.too_long,
    );
  });

  it('motivo sem mensagem própria usa a mensagem genérica de campo', () => {
    expect(fieldErrorMessage('name', 'motivo_novo')).toBe(FALLBACK_FIELD_ERROR);
  });
});
