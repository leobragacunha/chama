// Ligação entre o React Hook Form e as regras do domínio (T046/T047). Usado por todo formulário:
//   - domainResolver: valida no navegador com a função do domínio (ex.: validateSignUp) e põe cada
//     problema, em pt-BR, no campo certo;
//   - showFeedback: mostra nos campos os erros que voltaram do servidor (ver formFeedback) e leva o
//     foco ao primeiro deles (quem usa leitor de tela ouve o problema).
import type {
  FieldError,
  FieldErrors,
  FieldValues,
  Path,
  Resolver,
  UseFormSetError,
} from 'react-hook-form';
import type { ValidationIssue } from '@/domain/errors';
import type { FieldErrorMessages } from '@/app/strings/pt-BR';
import { issuesToFieldErrors, type FormFeedback } from './form-feedback';

/**
 * Nome de um campo de formulário simples (sem campos aninhados): uma chave do objeto que também é
 * um caminho do React Hook Form — assim serve ao `setError` sem conversão de tipo.
 */
export type FieldName<T extends FieldValues> = Extract<keyof T, string> & Path<T>;

type DomainValidation = { success: true } | { success: false; issues: ValidationIssue[] };

export function domainResolver<T extends FieldValues>(
  validate: (values: T) => DomainValidation,
  fields: readonly FieldName<T>[],
  /** Tabela de mensagens do formulário (padrão: a das telas de conta). Ver form-feedback.ts. */
  fieldMessages?: FieldErrorMessages,
): Resolver<T> {
  return (values) => {
    const validation = validate(values);
    if (validation.success) return { values, errors: {} };

    const messages = issuesToFieldErrors(validation.issues, fields, fieldMessages);
    const errors: Partial<Record<string, FieldError>> = {};
    for (const field of fields) {
      const message = messages[field];
      if (message !== undefined) errors[field] = { type: 'validation', message };
    }
    return { values: {}, errors: errors as FieldErrors<T> };
  };
}

export function showFeedback<T extends FieldValues>(
  feedback: FormFeedback<FieldName<T>>,
  fields: readonly FieldName<T>[],
  setError: UseFormSetError<T>,
): void {
  let focused = false;
  for (const field of fields) {
    const message = feedback.fieldErrors[field];
    if (message === undefined) continue;
    setError(field, { type: 'server', message }, { shouldFocus: !focused });
    focused = true;
  }
}
