// T030 — Testes de PROPRIEDADE da escala de notas (escritos ANTES do código: devem falhar até a T031).
//
// Um teste de unidade (T029) usa exemplos escolhidos à mão. Aqui enunciamos REGRAS que valem para
// QUALQUER entrada; o fast-check gera centenas de escalas e notas aleatórias tentando quebrá-las.
// Se achar um contraexemplo, ele o "encolhe" até o caso mais simples e mostra no relatório.
//
// UM teste = UMA propriedade.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { convertRating, defaultRating } from '@/domain/modality/scale';

// ---------------------------------------------------------------------------------------------
// Geradores: só produzem entradas que o banco aceitaria (supabase/migrations/0003_groups.sql).
// ---------------------------------------------------------------------------------------------

/**
 * Escala válida: inteiros com min < max (restrição group_modalities_scale_order).
 * Suposição do MVP: escalas começam em 0 ou mais (0–100, 0–5, 1–5, 1–10...). Logo max ≥ 1,
 * e a conversão "fração do máximo" (research R11) nunca divide por zero.
 */
const scaleArb = fc
  .record({ min: fc.integer({ min: 0, max: 10 }), span: fc.integer({ min: 1, max: 1000 }) })
  .map(({ min, span }) => ({ min, max: min + span }));

/** Nota válida dentro de uma escala: inteiro em [min, max]. */
const ratingInArb = (scale: { min: number; max: number }) =>
  fc.integer({ min: scale.min, max: scale.max });

/** Escala de origem + uma nota válida nela. */
const scaleWithRatingArb = scaleArb.chain((scale) =>
  ratingInArb(scale).map((value) => ({ scale, value })),
);

/** Percentual da nota padrão: 0–100 com até 2 casas decimais (numeric(5,2), check 0–100). */
const pctArb = fc.integer({ min: 0, max: 10_000 }).map((cents) => cents / 100);

// ---------------------------------------------------------------------------------------------

describe('convertRating — propriedades', () => {
  it('para qualquer nota e quaisquer escalas, o resultado é um número inteiro', () => {
    fc.assert(
      fc.property(scaleWithRatingArb, scaleArb, ({ scale: from, value }, to) => {
        expect(Number.isInteger(convertRating(value, from, to))).toBe(true);
      }),
    );
  });

  it('para qualquer nota e quaisquer escalas, o resultado fica dentro da escala de destino', () => {
    fc.assert(
      fc.property(scaleWithRatingArb, scaleArb, ({ scale: from, value }, to) => {
        const result = convertRating(value, from, to);
        expect(result).toBeGreaterThanOrEqual(to.min);
        expect(result).toBeLessThanOrEqual(to.max);
      }),
    );
  });

  it('converter para a mesma escala devolve a mesma nota', () => {
    fc.assert(
      fc.property(scaleWithRatingArb, ({ scale, value }) => {
        expect(convertRating(value, scale, scale)).toBe(value);
      }),
    );
  });
});

describe('defaultRating — propriedades', () => {
  it('para qualquer percentual e qualquer escala, a nota padrão é um número inteiro', () => {
    fc.assert(
      fc.property(pctArb, scaleArb, (pct, scale) => {
        expect(Number.isInteger(defaultRating(pct, scale))).toBe(true);
      }),
    );
  });

  it('para qualquer percentual e qualquer escala, a nota padrão fica dentro da escala', () => {
    fc.assert(
      fc.property(pctArb, scaleArb, (pct, scale) => {
        const result = defaultRating(pct, scale);
        expect(result).toBeGreaterThanOrEqual(scale.min);
        expect(result).toBeLessThanOrEqual(scale.max);
      }),
    );
  });
});
