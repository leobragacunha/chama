// T039 — Testes de unidade da validação de cadastro (escritos ANTES do código: devem falhar até a T042).
// Referências: FR-001, FR-002, data-model (profiles), research R6, BL-007.
//
// Contrato esperado da T042 (mesmo formato de validateModalityConfig):
//   validateSignUp({ name, email, password, username? })
//     → { success: true, data }                       dados já NORMALIZADOS, prontos para AuthPort.signUp
//     → { success: false, issues: ValidationIssue[] } com { field, reason }
//
// Motivos (códigos; a interface traduz para pt-BR):
//   required        campo obrigatório vazio ou só com espaços
//   too_short       abaixo do tamanho mínimo
//   too_long        acima do tamanho máximo
//   invalid_format  formato inválido (e-mail; caracteres do nome de usuário)
//
// As regras espelham o banco (supabase/migrations/0002_accounts_catalog.sql) e a normalização espelha
// o gatilho de cadastro (0007_profile_sync.sql: apara o nome; apara e põe em minúsculas o nome de
// usuário; nome de usuário vazio = sem nome de usuário). Assim o formulário avisa ANTES, no campo
// certo, e o banco continua sendo a defesa final.
//
// Como cada caso testa UM cenário:
//   - parte de um formulário BASE válido e muda UM campo;
//   - nas recusas, confere a lista EXATA de problemas (o campo e o motivo, e nenhum outro);
//   - nas normalizações, confere só o campo normalizado.
import { describe, expect, it } from 'vitest';
import { validateSignUp } from '@/domain/account/validation';

function validForm() {
  return {
    name: 'Bia Souza',
    email: 'bia@exemplo.com',
    password: 'segredo123',
    username: 'bia_10',
  };
}

/** Valida e devolve os dados normalizados; se recusar, o teste falha mostrando os problemas. */
function acceptedData(form: Parameters<typeof validateSignUp>[0]) {
  const result = validateSignUp(form);
  if (!result.success) throw new Error(`Recusado: ${JSON.stringify(result.issues)}`);
  return result.data;
}

describe('validateSignUp — nome', () => {
  it('aceita nome com 80 caracteres (limite superior do banco)', () => {
    const form = { ...validForm(), name: 'a'.repeat(80) };
    expect(validateSignUp(form)).toMatchObject({ success: true });
  });

  it('conta caracteres como o banco: 80 emojis cabem no limite de 80', () => {
    // Em JavaScript, '😀'.length é 2 (duas "unidades" UTF-16); no Postgres, char_length conta 1.
    // Se a validação usasse .length, recusaria um nome que o banco aceita.
    const form = { ...validForm(), name: '😀'.repeat(80) };
    expect(validateSignUp(form)).toMatchObject({ success: true });
  });

  it('recusa nome vazio', () => {
    const form = { ...validForm(), name: '' };
    expect(validateSignUp(form)).toEqual({
      success: false,
      issues: [{ field: 'name', reason: 'required' }],
    });
  });

  it('recusa nome só com espaços', () => {
    const form = { ...validForm(), name: '   ' };
    expect(validateSignUp(form)).toEqual({
      success: false,
      issues: [{ field: 'name', reason: 'required' }],
    });
  });

  it('recusa nome com 81 caracteres', () => {
    const form = { ...validForm(), name: 'a'.repeat(81) };
    expect(validateSignUp(form)).toEqual({
      success: false,
      issues: [{ field: 'name', reason: 'too_long' }],
    });
  });

  it('remove os espaços das pontas do nome', () => {
    expect(acceptedData({ ...validForm(), name: '  Bia Souza  ' }).name).toBe('Bia Souza');
  });
});

describe('validateSignUp — e-mail', () => {
  it('recusa e-mail vazio', () => {
    const form = { ...validForm(), email: '' };
    expect(validateSignUp(form)).toEqual({
      success: false,
      issues: [{ field: 'email', reason: 'required' }],
    });
  });

  it('recusa e-mail sem "@"', () => {
    const form = { ...validForm(), email: 'bia.exemplo.com' };
    expect(validateSignUp(form)).toEqual({
      success: false,
      issues: [{ field: 'email', reason: 'invalid_format' }],
    });
  });

  it('recusa e-mail sem domínio depois do "@"', () => {
    const form = { ...validForm(), email: 'bia@' };
    expect(validateSignUp(form)).toEqual({
      success: false,
      issues: [{ field: 'email', reason: 'invalid_format' }],
    });
  });

  it('recusa e-mail com espaço no meio', () => {
    const form = { ...validForm(), email: 'bia souza@exemplo.com' };
    expect(validateSignUp(form)).toEqual({
      success: false,
      issues: [{ field: 'email', reason: 'invalid_format' }],
    });
  });

  it('remove os espaços das pontas do e-mail (ex.: espaço deixado pelo corretor do celular)', () => {
    expect(acceptedData({ ...validForm(), email: ' bia@exemplo.com ' }).email).toBe(
      'bia@exemplo.com',
    );
  });
});

describe('validateSignUp — nome de usuário (opcional)', () => {
  it('aceita o cadastro sem nome de usuário', () => {
    const { name, email, password } = validForm();
    expect(validateSignUp({ name, email, password })).toMatchObject({ success: true });
  });

  it('aceita todos os caracteres permitidos: letras, números, "_" e "."', () => {
    const form = { ...validForm(), username: 'bia_souza.10' };
    expect(validateSignUp(form)).toMatchObject({ success: true });
  });

  it('aceita nome de usuário com 3 caracteres (limite inferior)', () => {
    const form = { ...validForm(), username: 'bia' };
    expect(validateSignUp(form)).toMatchObject({ success: true });
  });

  it('aceita nome de usuário com 30 caracteres (limite superior)', () => {
    const form = { ...validForm(), username: 'a'.repeat(30) };
    expect(validateSignUp(form)).toMatchObject({ success: true });
  });

  it('recusa nome de usuário com 2 caracteres', () => {
    const form = { ...validForm(), username: 'bi' };
    expect(validateSignUp(form)).toEqual({
      success: false,
      issues: [{ field: 'username', reason: 'too_short' }],
    });
  });

  it('recusa nome de usuário com 31 caracteres', () => {
    const form = { ...validForm(), username: 'a'.repeat(31) };
    expect(validateSignUp(form)).toEqual({
      success: false,
      issues: [{ field: 'username', reason: 'too_long' }],
    });
  });

  it('recusa nome de usuário com "@" (é o que permite ao login distinguir e-mail de nome de usuário)', () => {
    const form = { ...validForm(), username: 'bia@10' };
    expect(validateSignUp(form)).toEqual({
      success: false,
      issues: [{ field: 'username', reason: 'invalid_format' }],
    });
  });

  it('recusa nome de usuário com acento', () => {
    const form = { ...validForm(), username: 'joão' };
    expect(validateSignUp(form)).toEqual({
      success: false,
      issues: [{ field: 'username', reason: 'invalid_format' }],
    });
  });

  it('recusa nome de usuário com espaço no meio', () => {
    const form = { ...validForm(), username: 'bia souza' };
    expect(validateSignUp(form)).toEqual({
      success: false,
      issues: [{ field: 'username', reason: 'invalid_format' }],
    });
  });

  it('converte o nome de usuário para minúsculas', () => {
    expect(acceptedData({ ...validForm(), username: 'Bia_10' }).username).toBe('bia_10');
  });

  it('remove os espaços das pontas do nome de usuário', () => {
    expect(acceptedData({ ...validForm(), username: '  bia_10  ' }).username).toBe('bia_10');
  });

  it('trata nome de usuário vazio como "sem nome de usuário"', () => {
    expect(acceptedData({ ...validForm(), username: '' }).username).toBeUndefined();
  });

  it('trata nome de usuário só com espaços como "sem nome de usuário"', () => {
    expect(acceptedData({ ...validForm(), username: '   ' }).username).toBeUndefined();
  });
});

describe('validateSignUp — senha', () => {
  it('recusa senha vazia', () => {
    const form = { ...validForm(), password: '' };
    expect(validateSignUp(form)).toEqual({
      success: false,
      issues: [{ field: 'password', reason: 'required' }],
    });
  });

  it('aceita senha curta: no MVP não há regra própria de tamanho, vale a do provedor (BL-007)', () => {
    const form = { ...validForm(), password: '1' };
    expect(validateSignUp(form)).toMatchObject({ success: true });
  });

  it('não altera a senha: espaços nas pontas fazem parte dela', () => {
    expect(acceptedData({ ...validForm(), password: ' segredo 123 ' }).password).toBe(
      ' segredo 123 ',
    );
  });
});

describe('validateSignUp — vários problemas', () => {
  it('aponta todos os campos com problema de uma vez (o formulário mostra todos os erros juntos)', () => {
    const result = validateSignUp({ name: '', email: 'bia', password: '', username: 'b' });
    if (result.success) throw new Error('Esperava recusa');

    // A ordem dos problemas não faz parte do contrato: ordenamos por campo antes de comparar.
    const byField = [...result.issues].sort((a, b) => a.field.localeCompare(b.field));
    expect(byField).toEqual([
      { field: 'email', reason: 'invalid_format' },
      { field: 'name', reason: 'required' },
      { field: 'password', reason: 'required' },
      { field: 'username', reason: 'too_short' },
    ]);
  });
});
