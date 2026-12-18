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
import type { Role } from '@/data/ports';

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

/**
 * Mensagem de um problema de validação, por campo e motivo (os motivos vêm do domínio, ex.:
 * src/domain/account/validation.ts, e do adaptador, ex.: senha fraca). Aparece junto do campo.
 */
export const fieldErrorMessages = {
  name: {
    required: 'Informe seu nome.',
    too_long: 'Use no máximo 80 caracteres.',
  },
  email: {
    required: 'Informe seu e-mail.',
    invalid_format: 'Confira o e-mail. Exemplo: nome@exemplo.com',
    invalid: 'Confira o e-mail. Exemplo: nome@exemplo.com',
  },
  identifier: {
    required: 'Informe seu e-mail ou nome de usuário.',
  },
  password: {
    required: 'Informe a senha.',
    weak: 'Esta senha é fraca demais. Escolha uma mais longa.',
  },
  username: {
    too_short: 'Use pelo menos 3 caracteres.',
    too_long: 'Use no máximo 30 caracteres.',
    invalid_format: 'Use só letras sem acento, números, "_" e ".".',
  },
} as const satisfies Record<string, Record<string, string>>;

/** Tabela de mensagens por campo e motivo: cada formulário pode ter a sua (T055). */
export type FieldErrorMessages = Partial<Record<string, Partial<Record<string, string>>>>;

/**
 * Mensagens do formulário de grupo (T055): o "nome" aqui é o do GRUPO, com regras próprias
 * (src/domain/group/validation.ts), diferentes das do nome da pessoa na tabela acima.
 */
export const groupFieldErrorMessages = {
  name: {
    required: 'Informe o nome do grupo.',
    too_long: 'Use no máximo 60 caracteres.',
  },
  description: {
    too_long: 'Use no máximo 280 caracteres.',
  },
  modalityId: {
    required: 'Escolha a modalidade.',
    // Indisponível ou inexistente (create_group, T052).
    unavailable: 'Esta modalidade não está disponível. Escolha outra.',
  },
} as const satisfies Record<string, Record<string, string>>;

/** Para um motivo que ainda não tem mensagem própria. */
export const FALLBACK_FIELD_ERROR = 'Confira este campo.';

/** Tela de cadastro (T046). Os rótulos são o contrato com o E2E (tests/e2e/account-auth.spec.ts). */
export const signUpTexts = {
  name: 'Nome',
  email: 'E-mail',
  password: 'Senha',
  username: 'Nome de usuário (opcional)',
  usernameHint: 'Para entrar sem digitar o e-mail. Letras, números, "_" e ".".',
  submit: 'Criar conta',
  haveAccount: 'Já tem conta?',
  signIn: 'Entrar',
} as const;

/** Tela de login (T047). Os rótulos são o contrato com o E2E (tests/e2e/account-auth.spec.ts). */
export const signInTexts = {
  identifier: 'E-mail ou nome de usuário',
  password: 'Senha',
  submit: 'Entrar',
  forgotPassword: 'Esqueci a senha',
  noAccount: 'Ainda não tem conta?',
  signUp: 'Criar conta',
} as const;

/** Tela "Recuperar senha" (T048). Rótulos = contrato com o E2E. */
export const forgotPasswordTexts = {
  intro: 'Informe o e-mail da sua conta. Enviaremos um link para você criar uma nova senha.',
  email: 'E-mail',
  submit: 'Enviar link',
  // "Sucesso aparente": a mesma resposta exista ou não a conta (não revela quem tem cadastro).
  sent: 'Se houver uma conta com esse e-mail, enviamos um link para criar uma nova senha. Confira sua caixa de entrada.',
  backToSignIn: 'Voltar para o login',
} as const;

/** Tela "Nova senha" (T048), aberta pelo link do e-mail. Rótulos = contrato com o E2E. */
export const resetPasswordTexts = {
  password: 'Nova senha',
  submit: 'Salvar nova senha',
  invalidLink:
    'Este link não é mais válido. Ele pode ter expirado ou já ter sido usado. Peça um novo.',
  requestNewLink: 'Pedir um novo link',
} as const;

/** Nome de cada papel no grupo, como aparece na interface. */
export const roleLabels = {
  organizer: 'Organizador',
  player: 'Jogador',
} as const satisfies Record<Role, string>;

/** Tela "Meus grupos" (T123). Rótulos = contrato com o E2E (tests/e2e/create-group.spec.ts, T122). */
export const myGroupsTexts = {
  newGroup: 'Novo grupo',
  empty: 'Você ainda não participa de nenhum grupo. Crie o primeiro e convide a turma!',
} as const;

/** Página inicial do grupo (T056). Rótulos = contrato com o E2E (tests/e2e/create-group.spec.ts, T122). */
export const groupHomeTexts = {
  myRole: 'Seu papel',
  modality: 'Modalidade',
  sections: 'Seções do grupo',
  members: 'Membros',
  modalityConfig: 'Modalidade e avaliações',
  invites: 'Convites',
  deletions: 'Pedidos de exclusão',
  backToMyGroups: 'Voltar para Meus grupos',
} as const;

/** Tela "Novo grupo" (T055). Rótulos = contrato com o E2E (tests/e2e/create-group.spec.ts, T122). */
export const newGroupTexts = {
  name: 'Nome do grupo',
  nameHint: 'Até 60 caracteres. Ex.: Futsal de quinta',
  description: 'Descrição (opcional)',
  descriptionHint: 'Até 280 caracteres. Ex.: onde e quando vocês jogam.',
  modality: 'Modalidade',
  modalitiesLoading: 'Carregando modalidades…',
  modalityPlaceholder: 'Escolha a modalidade',
  modalitySearch: 'Buscar modalidade…',
  modalityNotFound: 'Nenhuma modalidade encontrada.',
  submit: 'Criar grupo',
  cancel: 'Cancelar',
} as const;

/**
 * Página do convite, /convite/:token (T063). Rótulos = contrato com o E2E
 * (tests/e2e/invite-link.spec.ts, T059). Link inválido e removido usam errorMessages.
 */
export const inviteTexts = {
  invitedTo: 'Você foi convidado para o grupo',
  needAccount: 'Para entrar no grupo, crie sua conta ou entre com a que você já tem.',
  signUp: 'Criar conta',
  signIn: 'Já tenho conta',
  joiningAs: (email: string) => `Você vai entrar como ${email}.`,
  confirm: 'Entrar no grupo',
  rejoin: 'Voltar ao grupo',
  decline: 'Agora não',
  switchAccount: 'Trocar de conta',
} as const;

/** Página de links de convite do grupo (T065). Rótulos = contrato com o E2E (T059). */
export const inviteLinksTexts = {
  intro:
    'Compartilhe um link no grupo de mensagens da turma. Quem abrir entra como jogador. Os links ' +
    'não expiram; revogue quando quiser que um link pare de funcionar.',
  generate: 'Gerar link',
  activeTitle: 'Links ativos',
  empty: 'Nenhum link ativo. Gere um para convidar a turma.',
  createdAt: (date: string) => `Criado em ${date}`,
  copy: 'Copiar link',
  copied: 'Link copiado!',
  share: 'Compartilhar',
  shareText: (groupName: string) => `Entre no grupo ${groupName} no Chama:`,
  revoke: 'Revogar',
  confirmRevoke: 'Confirmar revogação',
  revokeWarning: 'Quem ainda não entrou por este link não vai conseguir usá-lo.',
  cancel: 'Cancelar',
  revokedTitle: 'Links revogados',
  revokedAt: (date: string) => `Revogado em ${date}`,
  backToGroup: 'Voltar para o grupo',
} as const;

/** Lista de membros do grupo (T069). Rótulos = contrato com o E2E (tests/e2e/group-members.spec.ts). */
export const membersTexts = {
  list: 'Membros do grupo',
  // FR-028: entrou e ainda não teve as notas revisadas por um organizador.
  unrated: 'Não avaliado',
  backToGroup: 'Voltar para o grupo',
} as const;

/**
 * Página "sem acesso" (T070), para grupo de que a pessoa não participa OU que não existe. O texto é
 * o MESMO nos dois casos, para não revelar se o grupo existe (FR-023, SC-007). Rótulos = contrato
 * com o E2E (tests/e2e/no-access.spec.ts).
 */
export const noAccessTexts = {
  title: 'Sem acesso',
  description:
    'Você não tem acesso a este grupo. Para entrar, peça a um organizador o link de convite.',
  backToMyGroups: 'Ir para Meus grupos',
} as const;

/** Cabeçalho da área logada (T048). */
export const headerTexts = {
  signOut: 'Sair',
} as const;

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
