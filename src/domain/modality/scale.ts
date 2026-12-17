// Escala de notas de uma modalidade: nota padrão e conversão entre escalas (T031).
// Referências: FR-028, FR-029, FR-029a; spec (suposições: "Conversão de escala"); research R11.
//
// Regra decidida: a nota mantém a mesma FRAÇÃO DO MÁXIMO da escala (60/100 → 3/5), arredondada
// para o inteiro mais próximo, com empate (x,5) para cima, e limitada a [min, max].
// Nada de futsal aqui: a escala vem da configuração da modalidade do grupo (princípio II).

/** Escala de notas: inteiros com 0 ≤ min < max (validada pelo esquema de configuração, T033). */
export interface RatingScale {
  readonly min: number;
  readonly max: number;
}

/**
 * Arredonda para o inteiro mais próximo; empate (x,5) vai para cima.
 * Mesma fórmula da função SQL `public.default_rating` (`floor(x + 0.5)`), para app e banco
 * darem sempre o mesmo resultado.
 */
function roundHalfUp(x: number): number {
  return Math.floor(x + 0.5);
}

function clamp(value: number, scale: RatingScale): number {
  return Math.min(scale.max, Math.max(scale.min, value));
}

/**
 * Nota padrão de um membro novo: `pct`% do máximo da escala (60% de 0–100 = 60; de 0–5 = 3).
 * @param pct percentual de 0 a 100 (coluna `default_rating_pct`, até 2 casas decimais)
 */
export function defaultRating(pct: number, scale: RatingScale): number {
  // Multiplica ANTES de dividir: 57 * 50 / 100 = 28.5 (exato), mas 57 / 100 * 50 = 28.4999…
  // em ponto flutuante, o que arredondaria errado. O banco calcula do mesmo jeito.
  return clamp(roundHalfUp((pct * scale.max) / 100), scale);
}

/**
 * Converte uma nota de uma escala para outra mantendo a fração do máximo (60 em 0–100 → 3 em 0–5).
 * Usada quando o organizador muda a escala da modalidade (FR-029).
 */
export function convertRating(value: number, from: RatingScale, to: RatingScale): number {
  // Multiplica antes de dividir, pelo mesmo motivo de defaultRating.
  return clamp(roundHalfUp((value * to.max) / from.max), to);
}
