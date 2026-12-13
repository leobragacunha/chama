// T049 — Testes de unidade da validação de criação de grupo (escritos ANTES do código: devem falhar
// até a T051). Referências: FR-007, FR-008, data-model (groups).
//
// Contrato esperado da T051 (mesmo formato de validateSignUp):
//   validateCreateGroup({ name, description?, modalityId })
//     → { success: true, data }                       dados já NORMALIZADOS, prontos para GroupPort.createGroup
//     → { success: false, issues: ValidationIssue[] } com { field, reason }, um problema por campo
//
// Motivos (códigos; a interface traduz para pt-BR):
//   required   campo obrigatório vazio ou só com espaços
//   too_long   acima do tamanho máximo
//
// As regras espelham o banco (supabase/migrations/0003_groups.sql):
//   groups_name_length         char_length(btrim(name)) between 1 and 60
//   groups_description_length  description is null or char_length(description) <= 280
// Normalização: nome e descrição aparados; descrição vazia (ou só espaços) = sem descrição.
// Tamanhos contados em pontos de código, como o char_length do Postgres (não pelo .length do JS).
//
// A modalidade só precisa ter sido escolhida: se ela existe e está disponível quem decide é o
// servidor (create_group recusa modalidade indisponível — teste de integração da T050).
//
// Como cada caso testa UM cenário:
//   - parte de um formulário BASE válido e muda UM campo;
//   - nas recusas, confere a lista EXATA de problemas (o campo e o motivo, e nenhum outro);
//   - nas normalizações, confere só o campo normalizado.
import { describe, expect, it } from 'vitest';
import { validateCreateGroup, validateUpdateGroup } from '@/domain/group/validation';

function validForm() {
  return {
    name: 'Futsal de quinta',
    description: 'Quadra do clube, às 20h.',
    modalityId: '3f1c2a9e-8b7d-4c6e-9a51-2d0f4e6b7c8a',
  };
}

/** Valida e devolve os dados normalizados; se recusar, o teste falha mostrando os problemas. */
function acceptedData(form: Parameters<typeof validateCreateGroup>[0]) {
  const result = validateCreateGroup(form);
  if (!result.success) throw new Error(`Recusado: ${JSON.stringify(result.issues)}`);
  return result.data;
}

describe('validateCreateGroup — nome', () => {
  it('aceita nome com 60 caracteres (limite superior do banco)', () => {
    const form = { ...validForm(), name: 'a'.repeat(60) };
    expect(validateCreateGroup(form)).toMatchObject({ success: true });
  });

  it('conta caracteres como o banco: 60 emojis cabem no limite de 60', () => {
    // '⚽'.length é 1, mas '🥅'.length é 2 (duas unidades UTF-16); para o Postgres, ambos valem 1.
    const form = { ...validForm(), name: '🥅'.repeat(60) };
    expect(validateCreateGroup(form)).toMatchObject({ success: true });
  });

  it('conta o tamanho depois de aparar, como o banco (btrim): espaços nas pontas não contam', () => {
    const form = { ...validForm(), name: `  ${'a'.repeat(60)}  ` };
    expect(validateCreateGroup(form)).toMatchObject({ success: true });
  });

  it('recusa nome vazio', () => {
    const form = { ...validForm(), name: '' };
    expect(validateCreateGroup(form)).toEqual({
      success: false,
      issues: [{ field: 'name', reason: 'required' }],
    });
  });

  it('recusa nome só com espaços', () => {
    const form = { ...validForm(), name: '   ' };
    expect(validateCreateGroup(form)).toEqual({
      success: false,
      issues: [{ field: 'name', reason: 'required' }],
    });
  });

  it('recusa nome com 61 caracteres', () => {
    const form = { ...validForm(), name: 'a'.repeat(61) };
    expect(validateCreateGroup(form)).toEqual({
      success: false,
      issues: [{ field: 'name', reason: 'too_long' }],
    });
  });

  it('remove os espaços das pontas do nome', () => {
    expect(acceptedData({ ...validForm(), name: '  Futsal de quinta  ' }).name).toBe(
      'Futsal de quinta',
    );
  });
});

describe('validateCreateGroup — descrição (opcional)', () => {
  it('aceita o grupo sem descrição', () => {
    const { name, modalityId } = validForm();
    expect(validateCreateGroup({ name, modalityId })).toMatchObject({ success: true });
  });

  it('aceita descrição com 280 caracteres (limite superior do banco)', () => {
    const form = { ...validForm(), description: 'a'.repeat(280) };
    expect(validateCreateGroup(form)).toMatchObject({ success: true });
  });

  it('conta caracteres como o banco: 280 emojis cabem no limite de 280', () => {
    const form = { ...validForm(), description: '🥅'.repeat(280) };
    expect(validateCreateGroup(form)).toMatchObject({ success: true });
  });

  it('recusa descrição com 281 caracteres', () => {
    const form = { ...validForm(), description: 'a'.repeat(281) };
    expect(validateCreateGroup(form)).toEqual({
      success: false,
      issues: [{ field: 'description', reason: 'too_long' }],
    });
  });

  it('remove os espaços das pontas da descrição', () => {
    expect(acceptedData({ ...validForm(), description: '  Quadra do clube  ' }).description).toBe(
      'Quadra do clube',
    );
  });

  it('mantém as quebras de linha do meio da descrição', () => {
    expect(
      acceptedData({ ...validForm(), description: 'Quadra do clube\nàs 20h' }).description,
    ).toBe('Quadra do clube\nàs 20h');
  });

  it('trata descrição vazia como "sem descrição"', () => {
    expect(acceptedData({ ...validForm(), description: '' }).description).toBeUndefined();
  });

  it('trata descrição só com espaços como "sem descrição"', () => {
    expect(acceptedData({ ...validForm(), description: '   ' }).description).toBeUndefined();
  });
});

describe('validateCreateGroup — modalidade', () => {
  it('recusa o grupo sem modalidade escolhida', () => {
    const form = { ...validForm(), modalityId: '' };
    expect(validateCreateGroup(form)).toEqual({
      success: false,
      issues: [{ field: 'modalityId', reason: 'required' }],
    });
  });
});

describe('validateCreateGroup — vários problemas', () => {
  it('aponta todos os campos com problema de uma vez (o formulário mostra todos os erros juntos)', () => {
    const result = validateCreateGroup({ name: '', description: 'a'.repeat(281), modalityId: '' });
    if (result.success) throw new Error('Esperava recusa');

    // A ordem dos problemas não faz parte do contrato: ordenamos por campo antes de comparar.
    const byField = [...result.issues].sort((a, b) => a.field.localeCompare(b.field));
    expect(byField).toEqual([
      { field: 'description', reason: 'too_long' },
      { field: 'modalityId', reason: 'required' },
      { field: 'name', reason: 'required' },
    ]);
  });
});

// ---------------------------------------------------------------------------------------------
// T121 — Edição do grupo (GroupPort.updateGroup). Mesmas regras de tamanho da criação; a diferença
// é que cada campo é OPCIONAL no pedido (ausente = não muda) e a descrição aceita null (= remover).
// Contrato: validateUpdateGroup({ name?, description?: string | null })
//   → { success: true, data } só com os campos enviados, já normalizados
//   → { success: false, issues }
// ---------------------------------------------------------------------------------------------

/** Valida a edição e devolve os dados normalizados; se recusar, o teste falha mostrando os problemas. */
function acceptedPatch(patch: Parameters<typeof validateUpdateGroup>[0]) {
  const result = validateUpdateGroup(patch);
  if (!result.success) throw new Error(`Recusado: ${JSON.stringify(result.issues)}`);
  return result.data;
}

describe('validateUpdateGroup — campos ausentes', () => {
  it('aceita pedido sem nenhum campo, sem dados a mudar', () => {
    expect(acceptedPatch({})).toEqual({});
  });

  it('sem nome no pedido, o nome não aparece nos dados (não muda)', () => {
    expect(acceptedPatch({ description: 'Outra quadra' })).not.toHaveProperty('name');
  });

  it('sem descrição no pedido, a descrição não aparece nos dados (não muda)', () => {
    expect(acceptedPatch({ name: 'Futsal de sexta' })).not.toHaveProperty('description');
  });
});

describe('validateUpdateGroup — nome', () => {
  it('remove os espaços das pontas do nome', () => {
    expect(acceptedPatch({ name: '  Futsal de sexta  ' }).name).toBe('Futsal de sexta');
  });

  it('recusa nome só com espaços', () => {
    expect(validateUpdateGroup({ name: '   ' })).toEqual({
      success: false,
      issues: [{ field: 'name', reason: 'required' }],
    });
  });

  it('recusa nome com 61 caracteres', () => {
    expect(validateUpdateGroup({ name: 'a'.repeat(61) })).toEqual({
      success: false,
      issues: [{ field: 'name', reason: 'too_long' }],
    });
  });
});

describe('validateUpdateGroup — descrição', () => {
  it('descrição null pede para remover a descrição', () => {
    expect(acceptedPatch({ description: null }).description).toBeNull();
  });

  it('descrição só com espaços também remove a descrição (null)', () => {
    expect(acceptedPatch({ description: '   ' }).description).toBeNull();
  });

  it('remove os espaços das pontas da descrição', () => {
    expect(acceptedPatch({ description: '  Outra quadra  ' }).description).toBe('Outra quadra');
  });

  it('recusa descrição com 281 caracteres', () => {
    expect(validateUpdateGroup({ description: 'a'.repeat(281) })).toEqual({
      success: false,
      issues: [{ field: 'description', reason: 'too_long' }],
    });
  });
});
