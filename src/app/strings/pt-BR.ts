// Textos da interface em português do Brasil (T036).
//
// Regras:
//   - Todo texto que o usuário vê sai daqui (o código e os identificadores ficam em inglês).
//   - Erros chegam como DomainError com um CÓDIGO estável (src/domain/errors.ts); a interface
//     escolhe a mensagem por esse código. Trocar o back-end não muda nenhum texto.
//   - Um erro INESPERADO (sem código) nunca mostra o texto técnico: ele pode revelar detalhes
//     internos (nomes de tabelas, consultas) e não ajuda quem está usando o app.
//   - Tom: direto e amigável, tratando a pessoa por "você" (docs/00-marca.md).
import { isDomainError, type DomainErrorCode } from '@/domain/errors';

/** Nome do produto na interface (docs/00-marca.md). */
export const APP_NAME = 'Chama';

/** Textos comuns a várias telas. */
export const common = {
  loading: 'Carregando…',
  underConstruction: 'Esta página ainda está em construção.',
  backToStart: 'Voltar ao início',
  notFoundDescription: 'Este endereço não existe ou mudou.',
} as const;

/** Título de cada página (rotas de contracts/routes-and-functions.md). */
export const pageTitles = {
  signIn: 'Entrar',
  signUp: 'Criar conta',
  forgotPassword: 'Recuperar senha',
  resetPassword: 'Nova senha',
  invite: 'Convite',
  groups: 'Meus grupos',
  newGroup: 'Novo grupo',
  group: 'Grupo',
  members: 'Membros',
  member: 'Membro',
  invites: 'Convites',
  modality: 'Modalidade',
  deletions: 'Pedidos de exclusão',
  account: 'Minha conta',
  notFound: 'Página não encontrada',
} as const;

/**
 * Mensagem de cada código de erro. O tipo Record obriga a ter TODOS os códigos: um código novo sem
 * mensagem é erro de compilação.
 */
export const errorMessages: Record<DomainErrorCode, string> = {
  // FR-004: mensagem genérica, sem dizer qual dado está errado.
  INVALID_CREDENTIALS: 'Não foi possível entrar com esses dados. Confira o login e a senha.',
  EMAIL_TAKEN: 'Este e-mail já está em uso por outra conta.',
  USERNAME_TAKEN: 'Este nome de usuário já está em uso. Escolha outro.',
  // Os problemas de cada campo aparecem junto do campo; esta é a mensagem geral.
  VALIDATION_FAILED: 'Alguns campos precisam de ajuste. Confira os destaques.',
  NOT_A_MEMBER: 'Você não participa deste grupo.',
  FORBIDDEN: 'Só organizadores do grupo podem fazer isso.',
  // FR-010
  LAST_ORGANIZER:
    'O grupo precisa de pelo menos um organizador. Promova outra pessoa a organizador antes.',
  // FR-036. Com a lista de grupos em mãos, errorMessage cita cada um (ver soleOrganizerMessage).
  SOLE_ORGANIZER:
    'Você é o único organizador de algum grupo. Promova outra pessoa a organizador antes de ' +
    'excluir sua conta.',
  // FR-016: orientar a procurar o organizador.
  INVITE_INVALID: 'Este convite não é mais válido. Peça um novo link a um organizador do grupo.',
  // FR-018: removido só volta por convite direto.
  MEMBER_REMOVED:
    'Você foi removido deste grupo e não pode voltar por link. Peça a um organizador que ' +
    'convide você diretamente.',
  ALREADY_MEMBER: 'Esta pessoa já participa do grupo.',
  // FR-035: sugerir a exclusão do grupo.
  ONLY_MODALITY:
    'Esta é a única modalidade do grupo e não pode ser excluída. Se quiser, você pode pedir a ' +
    'exclusão do grupo.',
  DELETION_PENDING: 'Já existe um pedido de exclusão aguardando a resposta dos organizadores.',
};

/** Mensagem para qualquer erro que não seja um DomainError (falha de rede, bug, erro do banco). */
export const UNEXPECTED_ERROR_MESSAGE = 'Algo deu errado. Tente de novo em instantes.';

function soleOrganizerMessage(groupNames: string[]): string {
  const list = new Intl.ListFormat('pt-BR', { style: 'long', type: 'conjunction' }).format(
    groupNames,
  );
  return (
    `Você é o único organizador de ${list}. Promova outra pessoa a organizador ` +
    `${groupNames.length > 1 ? 'nesses grupos' : 'nesse grupo'} antes de excluir sua conta.`
  );
}

/** Texto para mostrar ao usuário a partir de qualquer erro capturado. */
export function errorMessage(error: unknown): string {
  if (!isDomainError(error)) return UNEXPECTED_ERROR_MESSAGE;

  if (isDomainError(error, 'SOLE_ORGANIZER')) {
    return soleOrganizerMessage(error.details.groups.map((group) => group.groupName));
  }
  return errorMessages[error.code];
}
