// T036 — Testes do módulo de textos pt-BR (escritos ANTES do código).
// O que importa testar aqui não é a redação (isso é revisão), e sim as REGRAS:
//   - todo código de DomainError tem mensagem;
//   - a mensagem certa é escolhida para cada erro;
//   - um erro inesperado NUNCA mostra o texto técnico ao usuário.
import { describe, expect, it } from 'vitest';
import { errorMessage, errorMessages, UNEXPECTED_ERROR_MESSAGE } from '@/app/strings/pt-BR';
import { DOMAIN_ERROR_CODES, DomainError } from '@/domain/errors';

describe('errorMessages', () => {
  it.each(DOMAIN_ERROR_CODES)('o código %s tem uma mensagem em pt-BR', (code) => {
    expect(errorMessages[code].trim()).not.toBe('');
  });
});

describe('errorMessage', () => {
  it('devolve a mensagem do código de um DomainError', () => {
    expect(errorMessage(new DomainError('FORBIDDEN'))).toBe(errorMessages.FORBIDDEN);
  });

  it('SOLE_ORGANIZER cita o nome de cada grupo em que a pessoa é a única organizadora', () => {
    const error = new DomainError('SOLE_ORGANIZER', {
      details: {
        groups: [
          { groupId: 'g1', groupName: 'Futsal da Firma' },
          { groupId: 'g2', groupName: 'Pelada de Quinta' },
        ],
      },
    });

    const message = errorMessage(error);
    expect(message).toContain('Futsal da Firma');
    expect(message).toContain('Pelada de Quinta');
  });

  it('um erro inesperado mostra a mensagem genérica, e não o texto técnico', () => {
    const technical = new Error('relation "public.profiles" does not exist');
    expect(errorMessage(technical)).toBe(UNEXPECTED_ERROR_MESSAGE);
  });

  it('um valor lançado que nem é um Error também mostra a mensagem genérica', () => {
    expect(errorMessage('falhou')).toBe(UNEXPECTED_ERROR_MESSAGE);
  });
});
