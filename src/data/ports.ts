// Portas da camada de dados (T012, contracts/data-layer.md, research R4).
//
// Estas interfaces são o CONTRATO ESTÁVEL entre a aplicação React e o back-end:
//   - a implementação atual é o adaptador Supabase (src/data/supabase/);
//   - uma futura API própria (Django, FastAPI ou Node.js) só precisa implementar as mesmas portas.
// Componentes React nunca falam com o adaptador diretamente: usam hooks (src/app/hooks/) que
// recebem estas portas.
//
// Regras do contrato:
//   - Falhas previstas chegam SEMPRE como DomainError (src/domain/errors.ts), nunca como erro cru.
//   - Nada aqui depende do Supabase: nenhum token, nenhum nome de tabela, nenhum tipo da biblioteca.
//   - Nada aqui depende de futsal (princípio II): atributos, escala e parâmetros são dados.
//   - Datas trafegam como texto ISO 8601 (ex.: "2026-11-28T13:13:07Z"), fácil de serializar em
//     qualquer back-end.
//   - Mudança neste arquivo = mudança de contrato: atualize contracts/data-layer.md junto.
//   - As portas podem usar tipos do DOMÍNIO (src/domain); o domínio nunca importa daqui.

import type { Role } from '@/domain/membership/transitions';
import type { RatingScale } from '@/domain/modality/scale';

// ---------------------------------------------------------------------------------------------
// Tipos básicos
// ---------------------------------------------------------------------------------------------

export type Id = string;

/** Papel do membro no grupo. Definido no domínio; reexportado porque faz parte do contrato. */
export type { Role };

/** Data e hora em texto ISO 8601. */
export type IsoDateTime = string;

/** Função que cancela uma inscrição (ex.: parar de ouvir mudanças de sessão). */
export type Unsubscribe = () => void;

// ---------------------------------------------------------------------------------------------
// Conta e sessão (US1, US7)
// ---------------------------------------------------------------------------------------------

/**
 * Sessão de quem está logado. Não expõe tokens: guardar e renovar tokens é detalhe do adaptador.
 * `userId` identifica a conta de login; o perfil do Chama se obtém com `AccountPort.getMyProfile`.
 */
export interface Session {
  userId: Id;
  email: string;
}

/** Perfil da própria pessoa (só ela vê o e-mail — FR-006, data-model "Regras de acesso"). */
export interface Profile {
  id: Id;
  name: string;
  email: string;
  username: string | null;
  avatarUrl: string | null;
}

// ---------------------------------------------------------------------------------------------
// Grupos e modalidades (US2, US8)
// ---------------------------------------------------------------------------------------------

/** Modalidade do catálogo do sistema (MVP: só futsal — FR-008). */
export interface ModalitySummary {
  id: Id;
  key: string;
  name: string;
}

/** Modalidade dentro de um grupo (cada grupo tem a própria configuração — FR-025). */
export interface GroupModalitySummary {
  groupModalityId: Id;
  modality: ModalitySummary;
}

/** Item da lista "meus grupos" (FR-024). */
export interface GroupSummary {
  id: Id;
  name: string;
  myRole: Role;
}

/** Grupo visto por um membro ativo (FR-023). */
export interface GroupDetail {
  id: Id;
  name: string;
  description: string | null;
  myRole: Role;
  modalities: GroupModalitySummary[];
  createdAt: IsoDateTime;
}

// ---------------------------------------------------------------------------------------------
// Membros, participação e notas (US4, US5, US6)
// ---------------------------------------------------------------------------------------------

/**
 * Membro ativo na lista do grupo (FR-022).
 * NÃO contém e-mail: o e-mail de outros membros nunca sai do banco (data-model, RLS).
 */
export interface MemberSummary {
  membershipId: Id;
  profileId: Id;
  name: string;
  username: string | null;
  avatarUrl: string | null;
  role: Role;
  /**
   * Ainda "não avaliado" em ALGUMA modalidade do grupo (FR-028). Na lista, para a marca aparecer
   * sem buscar o detalhe de cada membro; o detalhe diz em qual modalidade (MemberModalityProfile).
   */
  isUnrated: boolean;
}

/** Nota de um atributo. Sempre inteira e dentro da escala da modalidade (FR-029a). */
export interface Rating {
  attributeId: Id;
  attributeKey: string;
  value: number;
  /** Quem deu a nota; nulo quando foi o sistema (nota padrão, conversão de escala). */
  updatedBy: Id | null;
  updatedAt: IsoDateTime;
}

/** Participação do membro numa modalidade do grupo (FR-020, FR-024, FR-028). */
export interface MemberModalityProfile {
  memberModalityProfileId: Id;
  groupModalityId: Id;
  /** Posição avaliada; o valor vem da configuração da modalidade (MVP: `linha`). */
  position: string;
  /** Sinalização "não avaliado" (FR-028). */
  isUnrated: boolean;
  ratings: Rating[];
}

/** Membro com os dados de participação (notas visíveis a todos os membros — princípio V). */
export interface MemberDetail extends MemberSummary {
  joinedAt: IsoDateTime;
  modalityProfiles: MemberModalityProfile[];
}

/**
 * Edição dos dados de participação, feita por organizadores (FR-020).
 * O papel muda por `MembershipPort.setRole`; dados de conta não são editáveis aqui (FR-006).
 */
export interface ParticipationInput {
  groupModalityId: Id;
  position?: string;
  ratings?: { attributeId: Id; value: number }[];
}

// ---------------------------------------------------------------------------------------------
// Convites (US3)
// ---------------------------------------------------------------------------------------------

/** Link de convite: revogável, não expira, vários por grupo (FR-013, research R8). */
export interface InviteLink {
  id: Id;
  token: string;
  createdAt: IsoDateTime;
  revokedAt: IsoDateTime | null;
}

/**
 * O que a página de confirmação mostra ao abrir um link válido.
 * Quem não é membro vê APENAS o nome do grupo (FR-023, constituição princípio V).
 * Link inválido e membro removido não chegam aqui: viram INVITE_INVALID e MEMBER_REMOVED.
 */
export type InvitePreview = { groupName: string } & (
  | { viewer: 'signed_out' } // precisa entrar ou se cadastrar antes (FR-014)
  | { viewer: 'can_join' } // logado, nunca participou
  | { viewer: 'can_rejoin' } // saiu por conta própria; volta com o perfil preservado (FR-037)
  | { viewer: 'already_member'; groupId: Id } // só leva ao grupo, sem novo vínculo (FR-015)
);

/** Resultado da busca EXATA por e-mail ou nome de usuário: só nome e foto (FR-017, R8). */
export interface AccountMatch {
  profileId: Id;
  name: string;
  avatarUrl: string | null;
}

export type DirectInviteStatus = 'pending' | 'accepted' | 'declined' | 'canceled';

/** Convite direto, com o papel definido pelo organizador (FR-017). */
export interface DirectInvite {
  id: Id;
  groupId: Id;
  /** Única informação do grupo visível ao convidado antes de entrar (FR-023). */
  groupName: string;
  role: Role;
  status: DirectInviteStatus;
  createdAt: IsoDateTime;
}

// ---------------------------------------------------------------------------------------------
// Configuração da modalidade do grupo (US9) — tudo como dados (princípio II)
// ---------------------------------------------------------------------------------------------

/**
 * Escala de notas, ex.: { min: 0, max: 100 }. Definida no domínio (src/domain/modality/scale.ts),
 * que é quem calcula com ela; reexportada aqui porque faz parte do contrato.
 */
export type { RatingScale };

/** Atributo avaliado, ex.: { key: 'passe', label: 'Passe', weight: 1, position: 'linha' }. */
export interface ModalityAttribute {
  id: Id;
  key: string;
  label: string;
  weight: number;
  position: string;
  sortOrder: number;
}

/**
 * Parâmetros de partida da modalidade (times, jogadores por time, vagas, goleiros...).
 * Formato definido pela própria modalidade e validado pelo esquema do domínio (T033, research R10);
 * por isso o contrato não fixa nenhum campo de futsal.
 */
export type ModalitySettings = Readonly<Record<string, unknown>>;

export interface GroupModalityConfig {
  groupModalityId: Id;
  modality: ModalitySummary;
  scale: RatingScale;
  /** Nota padrão em % da escala, 0–100 (FR-028; futsal: 60). */
  defaultRatingPct: number;
  usualLocation: string | null;
  usualSchedule: string | null;
  settings: ModalitySettings;
  attributes: ModalityAttribute[];
}

/** Nota calculada pelo domínio, que a implementação grava na mesma transação (research R5). */
export interface ComputedRating {
  memberModalityProfileId: Id;
  /** Pela chave, porque um atributo recém-criado ainda não tem `id`. */
  attributeKey: string;
  value: number;
}

/**
 * Alteração de configuração. Campos ausentes não mudam.
 * Já traz as notas calculadas pelo domínio (conversão de escala — FR-029; nota padrão de atributo
 * novo — FR-028); a implementação valida permissão e limites e aplica tudo numa transação.
 */
export interface ConfigChange {
  scale?: RatingScale;
  defaultRatingPct?: number;
  usualLocation?: string | null;
  usualSchedule?: string | null;
  settings?: ModalitySettings;
  attributes?: {
    added?: Omit<ModalityAttribute, 'id'>[];
    updated?: (Pick<ModalityAttribute, 'id'> & Partial<Omit<ModalityAttribute, 'id' | 'key'>>)[];
    /** Excluir um atributo apaga as notas dele para todos (FR-027). */
    removedIds?: Id[];
  };
  computedRatings?: {
    reason: 'attribute_added' | 'scale_changed';
    values: ComputedRating[];
  }[];
}

// ---------------------------------------------------------------------------------------------
// Pedidos de exclusão (US10, US11)
// ---------------------------------------------------------------------------------------------

export type DeletionTarget = { kind: 'group' } | { kind: 'group_modality'; groupModalityId: Id };

export type DeletionRequestStatus = 'pending' | 'completed' | 'canceled';

/** Pedido que exige a confirmação de todos os organizadores atuais (FR-032, research R12). */
export interface DeletionRequest {
  id: Id;
  groupId: Id;
  target: DeletionTarget;
  requestedByMembershipId: Id;
  status: DeletionRequestStatus;
  /** Quem solicitou já entra como `confirm`; qualquer `refuse` cancela o pedido. */
  responses: { membershipId: Id; decision: 'confirm' | 'refuse' }[];
  createdAt: IsoDateTime;
}

// ---------------------------------------------------------------------------------------------
// Portas — assinaturas idênticas a contracts/data-layer.md
// ---------------------------------------------------------------------------------------------

export interface AuthPort {
  signUp(input: {
    name: string;
    email: string;
    password: string;
    username?: string;
  }): Promise<Session>;
  signIn(input: { identifier: string; password: string }): Promise<Session>; // e-mail ou nome de usuário (FR-003, FR-004)
  signOut(): Promise<void>;
  requestPasswordReset(email: string): Promise<void>; // sempre "ok" (não revela se o e-mail existe)
  completePasswordReset(newPassword: string): Promise<void>;
  currentSession(): Promise<Session | null>;
  onSessionChange(cb: (s: Session | null) => void): Unsubscribe;
}

export interface AccountPort {
  getMyProfile(): Promise<Profile>;
  updateMyProfile(patch: {
    name?: string;
    email?: string;
    username?: string | null;
  }): Promise<Profile>; // FR-006
  uploadMyAvatar(file: Blob): Promise<Profile>;
  deleteMyAccount(): Promise<void>; // FR-036; erro SOLE_ORGANIZER com lista de grupos
}

export interface GroupPort {
  listAvailableModalities(): Promise<ModalitySummary[]>; // MVP: só futsal
  createGroup(input: { name: string; description?: string; modalityId: Id }): Promise<GroupDetail>; // FR-007, FR-009, FR-025
  listMyGroups(): Promise<GroupSummary[]>; // FR-024 (alternar entre grupos)
  getGroup(groupId: Id): Promise<GroupDetail>; // só membros ativos (FR-023)
  updateGroup(
    groupId: Id,
    patch: { name?: string; description?: string | null },
  ): Promise<GroupDetail>;
}

export interface MembershipPort {
  listMembers(groupId: Id): Promise<MemberSummary[]>; // ativos + papel (FR-022)
  getMember(groupId: Id, membershipId: Id): Promise<MemberDetail>;
  setRole(groupId: Id, membershipId: Id, role: Role): Promise<void>; // FR-019, FR-010
  removeMember(groupId: Id, membershipId: Id): Promise<void>; // FR-021
  leaveGroup(groupId: Id): Promise<void>; // FR-021
  updateParticipation(
    groupId: Id,
    membershipId: Id,
    input: ParticipationInput,
  ): Promise<MemberDetail>; // FR-020
}

export interface InvitePort {
  createInviteLink(groupId: Id): Promise<InviteLink>; // FR-013
  listInviteLinks(groupId: Id): Promise<InviteLink[]>;
  revokeInviteLink(groupId: Id, linkId: Id): Promise<void>;
  previewInvite(token: string): Promise<InvitePreview>; // nome do grupo + situação do usuário; erro INVITE_INVALID / MEMBER_REMOVED
  acceptInviteLink(token: string): Promise<{ groupId: Id; reactivated: boolean }>; // FR-014, FR-015, FR-018, FR-037
  findAccountForInvite(groupId: Id, identifier: string): Promise<AccountMatch | null>; // busca exata (FR-017)
  sendDirectInvite(groupId: Id, profileId: Id, role: Role): Promise<DirectInvite>;
  listMyPendingDirectInvites(): Promise<DirectInvite[]>;
  respondDirectInvite(inviteId: Id, accept: boolean): Promise<void>;
}

export interface ModalityConfigPort {
  getConfig(groupId: Id, groupModalityId: Id): Promise<GroupModalityConfig>;
  updateConfig(
    groupId: Id,
    groupModalityId: Id,
    change: ConfigChange,
  ): Promise<GroupModalityConfig>;
  // ConfigChange já traz, calculadas pelo domínio, as notas convertidas/criadas (R5);
  // a implementação aplica tudo numa transação e valida permissão e limites (FR-025 a FR-030).
}

export interface DeletionPort {
  requestDeletion(groupId: Id, target: DeletionTarget): Promise<DeletionRequest>;
  listPendingDeletions(groupId: Id): Promise<DeletionRequest[]>; // FR-033
  respondDeletion(requestId: Id, decision: 'confirm' | 'refuse'): Promise<DeletionRequest>; // FR-032, FR-034
  cancelDeletion(requestId: Id): Promise<void>; // só o solicitante
}

/** Conjunto de portas que a aplicação recebe (montado pelo registro de adaptadores, T015). */
export interface DataPorts {
  auth: AuthPort;
  account: AccountPort;
  groups: GroupPort;
  membership: MembershipPort;
  invites: InvitePort;
  modalityConfig: ModalityConfigPort;
  deletion: DeletionPort;
}
