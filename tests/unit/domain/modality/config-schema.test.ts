// T032 — Testes de unidade do esquema de configuração de modalidade
// (escritos ANTES do código: devem falhar até a T033).
// Referências: FR-025 a FR-029a, princípio II, research R10, data-model (group_modalities).
//
// Contrato esperado da T033:
//   validateModalityConfig(input: unknown)
//     → { success: true, data }                       configuração válida
//     → { success: false, issues: ValidationIssue[] } com { field, reason } (vocabulário do domínio,
//                                                      não as mensagens do Zod)
//
// Como cada caso testa UM cenário:
//   - parte de uma configuração BASE válida, de uma modalidade FICTÍCIA (não futsal), e muda UM campo;
//   - confere a lista EXATA de problemas: o campo e o motivo esperados, e nenhum outro.
import { describe, expect, it } from 'vitest';
import { validateModalityConfig } from '@/domain/modality/config-schema';
import futsalCatalog from '../../../../supabase/catalog/futsal.json';

/** Modalidade inventada, com formato diferente do futsal: prova que o esquema é genérico. */
function validConfig() {
  return {
    scale: { min: 1, max: 10 },
    defaultRatingPct: 50,
    attributes: [
      { key: 'saque', label: 'Saque', weight: 2, position: 'quadra', sortOrder: 1 },
      { key: 'bloqueio', label: 'Bloqueio', weight: 1, position: 'quadra', sortOrder: 2 },
    ],
    settings: { teamCount: 2, playersPerTeam: 6 },
  };
}

describe('validateModalityConfig — aceita', () => {
  it('a configuração padrão do futsal do catálogo (supabase/catalog/futsal.json)', () => {
    expect(validateModalityConfig(futsalCatalog).success).toBe(true);
  });

  it('a configuração de uma modalidade que não é futsal (nada de futsal fixo no esquema)', () => {
    expect(validateModalityConfig(validConfig()).success).toBe(true);
  });

  it('escala começando em 0 (limite: o mínimo não pode ser negativo, mas 0 vale)', () => {
    const config = { ...validConfig(), scale: { min: 0, max: 10 } };
    expect(validateModalityConfig(config).success).toBe(true);
  });

  it('nota padrão de 0% (limite inferior da faixa)', () => {
    const config = { ...validConfig(), defaultRatingPct: 0 };
    expect(validateModalityConfig(config).success).toBe(true);
  });

  it('nota padrão de 100% (limite superior da faixa)', () => {
    const config = { ...validConfig(), defaultRatingPct: 100 };
    expect(validateModalityConfig(config).success).toBe(true);
  });

  it('rótulo de atributo com 60 caracteres (limite superior do banco)', () => {
    const config = validConfig();
    config.attributes[0]!.label = 'a'.repeat(60);
    expect(validateModalityConfig(config).success).toBe(true);
  });
});

describe('validateModalityConfig — recusa', () => {
  it('escala com mínimo igual ao máximo (o mínimo precisa ser MENOR que o máximo)', () => {
    const config = { ...validConfig(), scale: { min: 5, max: 5 } };
    expect(validateModalityConfig(config)).toEqual({
      success: false,
      issues: [{ field: 'scale.max', reason: 'not_above_min' }],
    });
  });

  it('escala com mínimo negativo', () => {
    const config = { ...validConfig(), scale: { min: -1, max: 10 } };
    expect(validateModalityConfig(config)).toEqual({
      success: false,
      issues: [{ field: 'scale.min', reason: 'negative' }],
    });
  });

  it('atributo com peso 0 (o peso precisa ser maior que zero)', () => {
    const config = validConfig();
    config.attributes[1]!.weight = 0;
    expect(validateModalityConfig(config)).toEqual({
      success: false,
      issues: [{ field: 'attributes.1.weight', reason: 'not_positive' }],
    });
  });

  it('dois atributos com a mesma chave (aponta o segundo, o repetido)', () => {
    const config = validConfig();
    config.attributes[1]!.key = 'saque';
    expect(validateModalityConfig(config)).toEqual({
      success: false,
      issues: [{ field: 'attributes.1.key', reason: 'duplicate' }],
    });
  });

  it('nota padrão abaixo de 0%', () => {
    const config = { ...validConfig(), defaultRatingPct: -0.01 };
    expect(validateModalityConfig(config)).toEqual({
      success: false,
      issues: [{ field: 'defaultRatingPct', reason: 'out_of_range' }],
    });
  });

  it('nota padrão acima de 100%', () => {
    const config = { ...validConfig(), defaultRatingPct: 100.01 };
    expect(validateModalityConfig(config)).toEqual({
      success: false,
      issues: [{ field: 'defaultRatingPct', reason: 'out_of_range' }],
    });
  });
});

// Regras que o banco já impõe (supabase/migrations/0003_groups.sql). O esquema as confere ANTES,
// para a interface mostrar o erro no campo certo em vez de uma recusa genérica do banco.
describe('validateModalityConfig — recusa (mesmas regras do banco)', () => {
  it('escala com número não inteiro', () => {
    const config = { ...validConfig(), scale: { min: 1, max: 10.5 } };
    expect(validateModalityConfig(config)).toEqual({
      success: false,
      issues: [{ field: 'scale.max', reason: 'not_integer' }],
    });
  });

  it('chave de atributo fora do formato técnico (só a–z, 0–9 e _)', () => {
    const config = validConfig();
    config.attributes[0]!.key = 'Saque';
    expect(validateModalityConfig(config)).toEqual({
      success: false,
      issues: [{ field: 'attributes.0.key', reason: 'invalid_format' }],
    });
  });

  it('rótulo de atributo em branco (só espaços)', () => {
    const config = validConfig();
    config.attributes[0]!.label = '   ';
    expect(validateModalityConfig(config)).toEqual({
      success: false,
      issues: [{ field: 'attributes.0.label', reason: 'blank' }],
    });
  });

  it('rótulo de atributo com 61 caracteres', () => {
    const config = validConfig();
    config.attributes[0]!.label = 'a'.repeat(61);
    expect(validateModalityConfig(config)).toEqual({
      success: false,
      issues: [{ field: 'attributes.0.label', reason: 'too_long' }],
    });
  });

  it('posição de atributo em branco (só espaços)', () => {
    const config = validConfig();
    config.attributes[0]!.position = '   ';
    expect(validateModalityConfig(config)).toEqual({
      success: false,
      issues: [{ field: 'attributes.0.position', reason: 'blank' }],
    });
  });

  it('parâmetros de partida (settings) que não são um objeto', () => {
    const config = { ...validConfig(), settings: [2, 6] };
    expect(validateModalityConfig(config)).toEqual({
      success: false,
      issues: [{ field: 'settings', reason: 'not_object' }],
    });
  });
});
