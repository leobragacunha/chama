// Erros de domínio do Chama (T011, contracts/data-layer.md).
//
// Toda falha "esperada" (regra de negócio, permissão, dado inválido) chega à interface como um
// DomainError com um `code` estável — nunca como erro cru do banco ou do Supabase. Assim:
//   - a interface escolhe a mensagem em pt-BR a partir do código (src/app/strings/pt-BR.ts);
//   - trocar o back-end no futuro (Django, FastAPI, Node) não muda nada para a interface,
//     desde que o novo adaptador devolva os mesmos códigos.
//
// TypeScript puro: este arquivo não importa React, Supabase nem nada de src/app ou src/data.

/** Lista FECHADA de códigos. Novo código = mudança de contrato (atualizar contracts/data-layer.md). */
export const DOMAIN_ERROR_CODES = [
  'INVALID_CREDENTIALS', // login falhou (mensagem genérica, FR-004)
  'EMAIL_TAKEN', // e-mail já usado por outra conta (FR-002)
  'USERNAME_TAKEN', // nome de usuário já usado (FR-002)
  'VALIDATION_FAILED', // dados inválidos; `details.issues` diz o campo e o motivo
  'NOT_A_MEMBER', // acesso a grupo de que não participa (FR-023)
  'FORBIDDEN', // ação permitida só a organizadores
  'LAST_ORGANIZER', // rebaixar/sair/remover o último organizador (FR-010)
  'SOLE_ORGANIZER', // excluir conta sendo único organizador; `details.groups` lista os grupos (FR-036)
  'INVITE_INVALID', // link revogado, inexistente ou de grupo excluído (FR-016)
  'MEMBER_REMOVED', // removido tentando entrar por link (FR-018)
  'ALREADY_MEMBER', // convite direto para quem já é membro ativo
  'ONLY_MODALITY', // excluir a única modalidade do grupo (FR-035)
  'DELETION_PENDING', // já existe pedido de exclusão pendente para o mesmo alvo
] as const;

export type DomainErrorCode = (typeof DOMAIN_ERROR_CODES)[number];

/** Um problema de validação: qual campo e por quê (o motivo é um código, não um texto pt-BR). */
export interface ValidationIssue {
  field: string;
  reason: string;
}

/**
 * Detalhes extras que alguns códigos carregam. Códigos fora deste mapa não têm detalhes.
 * O TypeScript exige os detalhes certos para cada código: `new DomainError('SOLE_ORGANIZER')`
 * sem a lista de grupos nem compila.
 */
interface DomainErrorDetailsByCode {
  VALIDATION_FAILED: { issues: ValidationIssue[] };
  SOLE_ORGANIZER: { groups: { groupId: string; groupName: string }[] };
}

export type DomainErrorDetails<C extends DomainErrorCode> = C extends keyof DomainErrorDetailsByCode
  ? DomainErrorDetailsByCode[C]
  : undefined;

type DomainErrorOptions<C extends DomainErrorCode> = {
  /** Mensagem técnica, para logs e depuração. NÃO é mostrada ao usuário. */
  message?: string;
  /** Erro original (ex.: erro do Postgres), para depuração. */
  cause?: unknown;
} & (C extends keyof DomainErrorDetailsByCode
  ? { details: DomainErrorDetailsByCode[C] }
  : { details?: undefined });

// Códigos com detalhes obrigatórios exigem o segundo argumento; os demais, não.
type DomainErrorArgs<C extends DomainErrorCode> = C extends keyof DomainErrorDetailsByCode
  ? [options: DomainErrorOptions<C>]
  : [options?: DomainErrorOptions<C>];

export class DomainError<C extends DomainErrorCode = DomainErrorCode> extends Error {
  readonly code: C;
  readonly details: DomainErrorDetails<C>;

  constructor(code: C, ...[options]: DomainErrorArgs<C>) {
    super(options?.message ?? `Domain error: ${code}`, { cause: options?.cause });
    this.name = 'DomainError';
    this.code = code;
    this.details = options?.details as DomainErrorDetails<C>;
  }
}

/** Diz se um valor qualquer é um dos códigos da lista fechada. */
export function isDomainErrorCode(value: unknown): value is DomainErrorCode {
  return typeof value === 'string' && (DOMAIN_ERROR_CODES as readonly string[]).includes(value);
}

/**
 * Formato com que um erro previsto viaja entre back-end e app: `{ code, details? }`.
 * É o formato das Edge Functions, do DETAIL das funções SQL e de uma futura API própria; por isso
 * a conversão mora aqui no domínio, e qualquer adaptador a reaproveita.
 *
 * Devolve `null` se o payload não for um erro previsto VÁLIDO (código fora da lista ou detalhes no
 * formato errado). Nesses casos o erro deve seguir como inesperado: inventar um código esconderia
 * um bug.
 */
export function domainErrorFromPayload(payload: unknown, cause?: unknown): DomainError | null {
  if (!isRecord(payload) || !isDomainErrorCode(payload.code)) return null;
  const { code, details } = payload;

  switch (code) {
    case 'VALIDATION_FAILED':
      return isValidationDetails(details) ? new DomainError(code, { details, cause }) : null;
    case 'SOLE_ORGANIZER':
      return isSoleOrganizerDetails(details) ? new DomainError(code, { details, cause }) : null;
    default:
      return new DomainError(code, { cause });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidationDetails(
  value: unknown,
): value is DomainErrorDetailsByCode['VALIDATION_FAILED'] {
  return (
    isRecord(value) &&
    Array.isArray(value.issues) &&
    value.issues.every(
      (issue) =>
        isRecord(issue) && typeof issue.field === 'string' && typeof issue.reason === 'string',
    )
  );
}

function isSoleOrganizerDetails(
  value: unknown,
): value is DomainErrorDetailsByCode['SOLE_ORGANIZER'] {
  return (
    isRecord(value) &&
    Array.isArray(value.groups) &&
    value.groups.every(
      (group) =>
        isRecord(group) && typeof group.groupId === 'string' && typeof group.groupName === 'string',
    )
  );
}

/**
 * Diz se `value` é um DomainError (opcionalmente, com um código específico).
 * Uso típico na interface: `if (isDomainError(e, 'LAST_ORGANIZER')) { ... }`.
 */
export function isDomainError<C extends DomainErrorCode>(
  value: unknown,
  code?: C,
): value is DomainError<C> {
  return value instanceof DomainError && (code === undefined || value.code === code);
}
