import { describe, expect, it } from 'vitest';
import {
  DOMAIN_ERROR_CODES,
  DomainError,
  domainErrorFromPayload,
  isDomainError,
} from '@/domain/errors';

describe('DomainError', () => {
  it('guarda o código e é um Error de verdade (tem pilha de chamadas e funciona com instanceof)', () => {
    const error = new DomainError('FORBIDDEN');

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe('FORBIDDEN');
    expect(error.name).toBe('DomainError');
    expect(error.stack).toBeDefined();
  });

  it('tem uma mensagem técnica padrão que contém o código (para logs, não para a interface)', () => {
    expect(new DomainError('NOT_A_MEMBER').message).toContain('NOT_A_MEMBER');
  });

  it('VALIDATION_FAILED informa quais campos falharam e por quê (contracts/data-layer.md)', () => {
    const error = new DomainError('VALIDATION_FAILED', {
      details: { issues: [{ field: 'name', reason: 'required' }] },
    });

    expect(error.details).toEqual({ issues: [{ field: 'name', reason: 'required' }] });
  });

  it('SOLE_ORGANIZER lista os grupos em que a pessoa é a única organizadora (FR-036)', () => {
    const error = new DomainError('SOLE_ORGANIZER', {
      details: { groups: [{ groupId: 'g1', groupName: 'Futsal da firma' }] },
    });

    expect(error.details.groups).toHaveLength(1);
    expect(error.details.groups[0]?.groupName).toBe('Futsal da firma');
  });

  it('guarda o erro original como "cause" (o adaptador do Supabase usará isso na T014)', () => {
    const original = new Error('duplicate key value violates unique constraint');
    const error = new DomainError('EMAIL_TAKEN', { cause: original });

    expect(error.cause).toBe(original);
  });
});

describe('DomainError: garantias de tipo (conferidas pelo `npm run typecheck`)', () => {
  it('exige os detalhes certos para cada código', () => {
    // Cada linha com @ts-expect-error PRECISA dar erro de tipo; se compilar, o typecheck falha.
    // @ts-expect-error SOLE_ORGANIZER sem a lista de grupos
    expect(() => new DomainError('SOLE_ORGANIZER')).not.toThrow();
    // @ts-expect-error VALIDATION_FAILED com detalhes no formato errado
    expect(() => new DomainError('VALIDATION_FAILED', { details: { groups: [] } })).not.toThrow();
    // @ts-expect-error código que não existe na lista fechada
    expect(() => new DomainError('UNKNOWN_CODE')).not.toThrow();
  });

  it('isDomainError com código estreita o tipo e dá acesso aos detalhes', () => {
    const error: unknown = new DomainError('SOLE_ORGANIZER', { details: { groups: [] } });

    if (isDomainError(error, 'SOLE_ORGANIZER')) {
      // Sem o estreitamento, `error.details.groups` não compilaria (error é `unknown`)
      expect(error.details.groups).toEqual([]);
    } else {
      expect.unreachable();
    }
  });
});

describe('isDomainError', () => {
  it('reconhece DomainError e rejeita qualquer outra coisa', () => {
    expect(isDomainError(new DomainError('INVITE_INVALID'))).toBe(true);
    expect(isDomainError(new Error('outro erro'))).toBe(false);
    expect(isDomainError({ code: 'FORBIDDEN' })).toBe(false); // objeto parecido não basta
    expect(isDomainError(null)).toBe(false);
  });

  it('pode verificar um código específico', () => {
    const error = new DomainError('LAST_ORGANIZER');

    expect(isDomainError(error, 'LAST_ORGANIZER')).toBe(true);
    expect(isDomainError(error, 'FORBIDDEN')).toBe(false);
  });
});

describe('domainErrorFromPayload (formato de erro trocado com o back-end: { code, details })', () => {
  it('cria o DomainError a partir de um payload válido', () => {
    const error = domainErrorFromPayload({ code: 'LAST_ORGANIZER' });

    expect(isDomainError(error, 'LAST_ORGANIZER')).toBe(true);
  });

  it('traz os detalhes quando o código exige', () => {
    const error = domainErrorFromPayload({
      code: 'SOLE_ORGANIZER',
      details: { groups: [{ groupId: 'g1', groupName: 'Futsal da firma' }] },
    });

    expect(isDomainError(error, 'SOLE_ORGANIZER') && error.details.groups[0]?.groupName).toBe(
      'Futsal da firma',
    );
  });

  it('guarda o erro original como causa', () => {
    const original = new Error('original');
    expect(domainErrorFromPayload({ code: 'FORBIDDEN' }, original)?.cause).toBe(original);
  });

  it('devolve null para qualquer coisa que não seja um erro previsto válido', () => {
    expect(domainErrorFromPayload(null)).toBeNull();
    expect(domainErrorFromPayload('FORBIDDEN')).toBeNull();
    expect(domainErrorFromPayload({ code: 'CODIGO_INVENTADO' })).toBeNull();
    // código que exige detalhes, sem detalhes ou com detalhes no formato errado
    expect(domainErrorFromPayload({ code: 'SOLE_ORGANIZER' })).toBeNull();
    expect(domainErrorFromPayload({ code: 'SOLE_ORGANIZER', details: { groups: 'x' } })).toBeNull();
    expect(
      domainErrorFromPayload({ code: 'VALIDATION_FAILED', details: { issues: [{ field: 1 }] } }),
    ).toBeNull();
  });
});

describe('DOMAIN_ERROR_CODES', () => {
  it('é exatamente a lista fechada do contrato (contracts/data-layer.md)', () => {
    expect([...DOMAIN_ERROR_CODES].sort()).toEqual(
      [
        'INVALID_CREDENTIALS',
        'EMAIL_TAKEN',
        'USERNAME_TAKEN',
        'VALIDATION_FAILED',
        'NOT_A_MEMBER',
        'FORBIDDEN',
        'LAST_ORGANIZER',
        'SOLE_ORGANIZER',
        'INVITE_INVALID',
        'MEMBER_REMOVED',
        'ALREADY_MEMBER',
        'ONLY_MODALITY',
        'DELETION_PENDING',
      ].sort(),
    );
  });
});
