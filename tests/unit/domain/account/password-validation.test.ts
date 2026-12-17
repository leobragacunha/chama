// T048 — Validação dos formulários de senha (escrito ANTES do código: falha até as funções existirem).
// Referências: FR-005 (recuperação de senha por e-mail), BL-007 (sem regra própria de senha no MVP).
import { describe, expect, it } from 'vitest';
import { validateNewPassword, validatePasswordResetRequest } from '@/domain/account/validation';

describe('validatePasswordResetRequest (pedir o link)', () => {
  it('aceita e-mail válido, sem espaços nas pontas', () => {
    expect(validatePasswordResetRequest({ email: '  bia@exemplo.com ' })).toEqual({
      success: true,
      data: { email: 'bia@exemplo.com' },
    });
  });

  it('recusa e-mail vazio, com required', () => {
    expect(validatePasswordResetRequest({ email: '' })).toEqual({
      success: false,
      issues: [{ field: 'email', reason: 'required' }],
    });
  });

  it('recusa e-mail sem formato de e-mail, com invalid_format', () => {
    expect(validatePasswordResetRequest({ email: 'bia.exemplo.com' })).toEqual({
      success: false,
      issues: [{ field: 'email', reason: 'invalid_format' }],
    });
  });
});

describe('validateNewPassword (redefinir)', () => {
  it('recusa senha vazia, com required', () => {
    expect(validateNewPassword({ password: '' })).toEqual({
      success: false,
      issues: [{ field: 'password', reason: 'required' }],
    });
  });

  it('aceita a senha como foi digitada (espaços fazem parte dela)', () => {
    expect(validateNewPassword({ password: ' nova senha ' })).toEqual({
      success: true,
      data: { password: ' nova senha ' },
    });
  });
});
