// Esquema GENÉRICO de configuração de modalidade (T033).
// Referências: FR-025 a FR-029a, princípio II, research R10, data-model (group_modalities).
//
// Princípio II: nada de futsal aqui. O esquema valida o FORMATO de qualquer modalidade (escala,
// nota padrão, atributos, parâmetros de partida); os VALORES do futsal são dados do catálogo
// (supabase/catalog/futsal.json).
//
// As regras espelham as restrições do banco (migrações 0003 e 0013): o esquema avisa antes, no campo
// certo, e o banco continua sendo a defesa final.
//
// Quem chama usa `validateModalityConfig`, que devolve problemas no vocabulário do domínio
// ({ field, reason }), e não as mensagens do Zod: o Zod é detalhe de implementação.
import { z } from 'zod';
import type { ValidationIssue } from '@/domain/errors';

/** Motivos de recusa deste esquema (códigos; a interface traduz para pt-BR). */
const REASONS = [
  'negative',
  'not_above_min',
  'not_integer',
  'out_of_range',
  'not_positive',
  'duplicate',
  'invalid_format',
  'blank',
  'too_long',
  'not_object',
] as const;

type ConfigReason = (typeof REASONS)[number];

/** Mensagem de erro do Zod = código do domínio; `validateModalityConfig` lê de volta. */
const reason = (code: ConfigReason) => ({ error: code });

// Limites espelhados de supabase/migrations/0003_groups.sql.
const ATTRIBUTE_KEY_FORMAT = /^[a-z0-9_]{1,40}$/; // group_modality_attributes_key_format
const LABEL_MAX_LENGTH = 60; // group_modality_attributes_label_length

const scaleSchema = z
  .object({
    min: z.number().int(reason('not_integer')).min(0, reason('negative')), // 0013
    max: z.number().int(reason('not_integer')),
  })
  .refine((scale) => scale.max > scale.min, { ...reason('not_above_min'), path: ['max'] });

const attributeSchema = z.object({
  key: z.string().regex(ATTRIBUTE_KEY_FORMAT, reason('invalid_format')),
  label: z
    .string()
    .refine((label) => label.trim().length >= 1, reason('blank'))
    .refine((label) => label.trim().length <= LABEL_MAX_LENGTH, reason('too_long')),
  weight: z.number().gt(0, reason('not_positive')),
  position: z.string().refine((position) => position.trim().length >= 1, reason('blank')),
  sortOrder: z.number().int(reason('not_integer')),
});

const attributesSchema = z.array(attributeSchema).superRefine((attributes, ctx) => {
  // A chave identifica o atributo dentro da modalidade (único no banco): aponta a REPETIDA.
  const seen = new Set<string>();
  attributes.forEach((attribute, index) => {
    if (seen.has(attribute.key)) {
      ctx.addIssue({ code: 'custom', message: 'duplicate', path: [index, 'key'] });
    }
    seen.add(attribute.key);
  });
});

export const modalityConfigSchema = z.object({
  scale: scaleSchema,
  /** Nota padrão em % do máximo da escala (FR-028). */
  defaultRatingPct: z.number().min(0, reason('out_of_range')).max(100, reason('out_of_range')),
  attributes: attributesSchema,
  /** Parâmetros de partida: o formato é da modalidade, por isso o esquema não fixa campos. */
  settings: z.record(z.string(), z.unknown(), reason('not_object')),
});

export type ModalityConfig = z.infer<typeof modalityConfigSchema>;

export type ModalityConfigValidation =
  { success: true; data: ModalityConfig } | { success: false; issues: ValidationIssue[] };

function isConfigReason(value: string): value is ConfigReason {
  return (REASONS as readonly string[]).includes(value);
}

/**
 * Valida uma configuração de modalidade vinda de qualquer lugar (catálogo, formulário, banco).
 * Problemas fora das regras acima (ex.: campo faltando ou de tipo errado) usam o código do Zod
 * como motivo (ex.: `invalid_type`).
 */
export function validateModalityConfig(input: unknown): ModalityConfigValidation {
  const result = modalityConfigSchema.safeParse(input);
  if (result.success) return { success: true, data: result.data };

  return {
    success: false,
    issues: result.error.issues.map((issue) => ({
      field: issue.path.map(String).join('.'),
      reason: isConfigReason(issue.message) ? issue.message : issue.code,
    })),
  };
}
