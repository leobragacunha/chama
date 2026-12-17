// T047 — Validação do formulário de login (escrito ANTES do código: falha até validateSignIn existir).
// Referências: FR-003 (login com e-mail OU nome de usuário), FR-004.
//
// A regra é pequena de propósito: só confere que os dois campos foram preenchidos. Formato de
// e-mail ou de nome de usuário NÃO é conferido aqui — dizer "esse nome de usuário não tem o formato
// certo" já revelaria algo, e quem decide se a credencial vale é o servidor (resposta genérica).
import { describe, expect, it } from 'vitest';
import { validateSignIn } from '@/domain/account/validation';

describe('validateSignIn', () => {
  it('aceita identificador e senha, com o identificador sem espaços nas pontas', () => {
    expect(validateSignIn({ identifier: '  bia_10  ', password: 'segredo123' })).toEqual({
      success: true,
      data: { identifier: 'bia_10', password: 'segredo123' },
    });
  });

  it('mantém a senha como foi digitada (espaços fazem parte dela)', () => {
    const validation = validateSignIn({ identifier: 'bia_10', password: ' segredo ' });

    expect(validation.success && validation.data.password).toBe(' segredo ');
  });

  it('recusa identificador vazio, com required', () => {
    expect(validateSignIn({ identifier: '', password: 'segredo123' })).toEqual({
      success: false,
      issues: [{ field: 'identifier', reason: 'required' }],
    });
  });

  it('recusa identificador só com espaços, com required', () => {
    expect(validateSignIn({ identifier: '   ', password: 'segredo123' })).toEqual({
      success: false,
      issues: [{ field: 'identifier', reason: 'required' }],
    });
  });

  it('recusa senha vazia, com required', () => {
    expect(validateSignIn({ identifier: 'bia_10', password: '' })).toEqual({
      success: false,
      issues: [{ field: 'password', reason: 'required' }],
    });
  });
});
