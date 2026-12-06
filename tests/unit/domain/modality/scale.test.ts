// T029 — Testes de unidade da escala de notas (escritos ANTES do código: devem falhar até a T031).
// Regras (spec, seção de suposições; research R11):
//   - nota padrão = pct% do MÁXIMO da escala, arredondada, limitada a [min, max];
//   - conversão = mesma fração do MÁXIMO: valor / de.max × para.max, arredondada, limitada;
//   - arredondamento para o inteiro mais próximo; empate (x,5) arredonda para CIMA;
//   - notas são sempre inteiras.
// Cada caso testa UM cenário, com valores escolhidos para que só aquela regra decida o resultado.
import { describe, expect, it } from 'vitest';
import { convertRating, defaultRating } from '@/domain/modality/scale';

const zeroTo100 = { min: 0, max: 100 };
const zeroTo5 = { min: 0, max: 5 };
const oneTo5 = { min: 1, max: 5 };

describe('defaultRating — nota padrão de um membro novo', () => {
  it('60% da escala 0–100 é 60 (exemplo da spec)', () => {
    expect(defaultRating(60, zeroTo100)).toBe(60);
  });

  it('60% da escala 0–5 é 3 (exemplo da spec)', () => {
    expect(defaultRating(60, zeroTo5)).toBe(3);
  });

  it('arredonda para baixo quando a parte decimal é menor que ,5 (65% de 5 = 3,25 → 3)', () => {
    expect(defaultRating(65, zeroTo5)).toBe(3);
  });

  it('arredonda para cima quando a parte decimal é maior que ,5 (75% de 5 = 3,75 → 4)', () => {
    expect(defaultRating(75, zeroTo5)).toBe(4);
  });

  it('empate exato arredonda para cima (50% de 5 = 2,5 → 3)', () => {
    expect(defaultRating(50, zeroTo5)).toBe(3);
  });

  it('nunca fica abaixo do mínimo da escala (0% da escala 1–5 daria 0 → 1)', () => {
    expect(defaultRating(0, oneTo5)).toBe(1);
  });

  it('100% é o máximo da escala', () => {
    expect(defaultRating(100, oneTo5)).toBe(5);
  });

  it('não cai na armadilha do ponto flutuante (57% de 50 = 28,5 → 29, igual à função SQL)', () => {
    // Em JavaScript, 57 / 100 * 50 = 28.499999999999996 (arredondaria para 28),
    // mas 57 * 50 / 100 = 28.5. O banco (default_rating, tipo numeric exato) devolve 29.
    expect(defaultRating(57, { min: 0, max: 50 })).toBe(29);
  });
});

describe('convertRating — conversão de nota ao mudar a escala', () => {
  it('60 na escala 0–100 vira 3 na escala 0–5 (exemplo da spec)', () => {
    expect(convertRating(60, zeroTo100, zeroTo5)).toBe(3);
  });

  it('70 na escala 0–100 vira 4 na escala 0–5: empate 3,5 arredonda para cima (exemplo da spec)', () => {
    expect(convertRating(70, zeroTo100, zeroTo5)).toBe(4);
  });

  it('arredonda para baixo quando a parte decimal é menor que ,5 (65 → 3,25 → 3)', () => {
    expect(convertRating(65, zeroTo100, zeroTo5)).toBe(3);
  });

  it('arredonda para cima quando a parte decimal é maior que ,5 (75 → 3,75 → 4)', () => {
    expect(convertRating(75, zeroTo100, zeroTo5)).toBe(4);
  });

  it('converte de uma escala menor para uma maior (3 em 0–5 vira 60 em 0–100)', () => {
    expect(convertRating(3, zeroTo5, zeroTo100)).toBe(60);
  });

  it('converter para a mesma escala não muda a nota', () => {
    expect(convertRating(7, { min: 0, max: 10 }, { min: 0, max: 10 })).toBe(7);
  });

  it('nunca fica abaixo do mínimo da escala de destino (0 em 0–100 daria 0 em 1–5 → 1)', () => {
    expect(convertRating(0, zeroTo100, oneTo5)).toBe(1);
  });

  it('o máximo da escala de origem vira o máximo da escala de destino (100 → 5)', () => {
    expect(convertRating(100, zeroTo100, oneTo5)).toBe(5);
  });

  it('não cai na armadilha do ponto flutuante (57 em 0–100 → 28,5 em 0–50 → 29)', () => {
    // 57 / 100 * 50 = 28.499999999999996 em JavaScript; 57 * 50 / 100 = 28.5.
    expect(convertRating(57, zeroTo100, { min: 0, max: 50 })).toBe(29);
  });
});
