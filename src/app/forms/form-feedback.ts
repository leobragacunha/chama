// Como um erro vira mensagem no formulário (T046). Testes: tests/unit/app/forms/form-feedback.test.ts.
//
// Regra: erro que tem CAMPO aparece junto do campo (a pessoa vê onde corrigir); o resto vira a
// mensagem geral do formulário. Serve a qualquer formulário: cada um diz quais campos tem.
import { isDomainError, type DomainErrorCode, type ValidationIssue } from '@/domain/errors';
import {
  errorMessage,
  FALLBACK_FIELD_ERROR,
  fieldErrorMessages,
  type FieldErrorMessages,
} from '@/app/strings/pt-BR';

// Cada formulário pode informar a PRÓPRIA tabela de mensagens (`messages`), porque o mesmo nome de
// campo pode ter regras diferentes (T055: "nome" da pessoa até 80; do grupo, até 60). Sem ela, vale
// a tabela padrão (fieldErrorMessages, das telas de conta).

/** Códigos de erro que pertencem a um campo específico. */
const FIELD_OF_CODE: Partial<Record<DomainErrorCode, string>> = {
  EMAIL_TAKEN: 'email',
  USERNAME_TAKEN: 'username',
};

export interface FormFeedback<F extends string> {
  /** Mensagem para mostrar junto de cada campo com problema. */
  fieldErrors: Partial<Record<F, string>>;
  /** Mensagem geral do formulário, ou null. */
  formError: string | null;
}

/** Mensagem de um problema de validação (campo + motivo), em pt-BR. */
export function fieldErrorMessage(
  field: string,
  reason: string,
  // Visão "por texto" da tabela: campo e motivo chegam como texto livre e podem não existir nela.
  messages: FieldErrorMessages = fieldErrorMessages,
): string {
  return messages[field]?.[reason] ?? FALLBACK_FIELD_ERROR;
}

/** Distribui os problemas de validação pelos campos do formulário (o primeiro de cada campo vale). */
export function issuesToFieldErrors<F extends string>(
  issues: readonly ValidationIssue[],
  fields: readonly F[],
  messages?: FieldErrorMessages,
): Partial<Record<F, string>> {
  const fieldErrors: Partial<Record<F, string>> = {};
  for (const issue of issues) {
    if (isField(issue.field, fields) && fieldErrors[issue.field] === undefined) {
      fieldErrors[issue.field] = fieldErrorMessage(issue.field, issue.reason, messages);
    }
  }
  return fieldErrors;
}

/** Traduz um erro capturado no envio do formulário em mensagens por campo e/ou geral. */
export function formFeedback<F extends string>(
  error: unknown,
  fields: readonly F[],
  messages?: FieldErrorMessages,
): FormFeedback<F> {
  if (isDomainError(error, 'VALIDATION_FAILED')) {
    const { issues } = error.details;
    const fieldErrors = issuesToFieldErrors(issues, fields, messages);
    // Algum problema sem campo na tela? A pessoa precisa saber que algo está errado.
    const unplaced = issues.some((issue) => !isField(issue.field, fields));
    return { fieldErrors, formError: unplaced ? errorMessage(error) : null };
  }

  if (isDomainError(error)) {
    const field = FIELD_OF_CODE[error.code];
    if (field !== undefined && isField(field, fields)) {
      const fieldErrors: Partial<Record<F, string>> = {};
      fieldErrors[field] = errorMessage(error);
      return { fieldErrors, formError: null };
    }
  }

  return { fieldErrors: {}, formError: errorMessage(error) };
}

function isField<F extends string>(value: string, fields: readonly F[]): value is F {
  return (fields as readonly string[]).includes(value);
}
