# Contrato: camada de dados (portas)

Estas interfaces são o **contrato estável** entre a aplicação React e o back-end. A implementação
atual é o adaptador Supabase (`src/data/supabase/`); uma futura API própria (Django, FastAPI ou
Node.js) precisa apenas implementar as mesmas portas. Componentes nunca importam o adaptador.

Erros são devolvidos como `DomainError` com um `code` estável (lista no fim), nunca como erros
crus do banco. Mensagens para o usuário são resolvidas na interface a partir do `code` (pt-BR).

```ts
// src/data/ports.ts (assinaturas — sem implementação)

type Id = string;
type Role = 'organizer' | 'player';

interface AuthPort {
  signUp(input: { name: string; email: string; password: string; username?: string }): Promise<Session>;
  signIn(input: { identifier: string; password: string }): Promise<Session>; // e-mail ou nome de usuário (FR-003, FR-004)
  signOut(): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;          // sempre "ok" (não revela se o e-mail existe)
  completePasswordReset(newPassword: string): Promise<void>;
  currentSession(): Promise<Session | null>;
  onSessionChange(cb: (s: Session | null) => void): Unsubscribe;
}

interface AccountPort {
  getMyProfile(): Promise<Profile>;
  updateMyProfile(patch: { name?: string; email?: string; username?: string | null }): Promise<Profile>; // FR-006
  uploadMyAvatar(file: Blob): Promise<Profile>;
  deleteMyAccount(): Promise<void>;                            // FR-036; erro SOLE_ORGANIZER com lista de grupos
}

interface GroupPort {
  listAvailableModalities(): Promise<ModalitySummary[]>;     // MVP: só futsal
  createGroup(input: { name: string; description?: string; modalityId: Id }): Promise<GroupDetail>; // FR-007, FR-009, FR-025
  listMyGroups(): Promise<GroupSummary[]>;                   // FR-024 (alternar entre grupos)
  getGroup(groupId: Id): Promise<GroupDetail>;               // só membros ativos (FR-023)
  updateGroup(groupId: Id, patch: { name?: string; description?: string | null }): Promise<GroupDetail>;
}

interface MembershipPort {
  listMembers(groupId: Id): Promise<MemberSummary[]>;        // ativos + papel (FR-022) + isUnrated (FR-028)
  getMember(groupId: Id, membershipId: Id): Promise<MemberDetail>;
  setRole(groupId: Id, membershipId: Id, role: Role): Promise<void>;           // FR-019, FR-010
  removeMember(groupId: Id, membershipId: Id): Promise<void>;                  // FR-021
  leaveGroup(groupId: Id): Promise<void>;                                      // FR-021
  updateParticipation(groupId: Id, membershipId: Id, input: ParticipationInput): Promise<MemberDetail>; // FR-020
}

interface InvitePort {
  createInviteLink(groupId: Id): Promise<InviteLink>;        // FR-013
  listInviteLinks(groupId: Id): Promise<InviteLink[]>;
  revokeInviteLink(groupId: Id, linkId: Id): Promise<void>;
  previewInvite(token: string): Promise<InvitePreview>;      // nome do grupo + situação do usuário; erro INVITE_INVALID / MEMBER_REMOVED
  acceptInviteLink(token: string): Promise<{ groupId: Id; reactivated: boolean }>; // FR-014, FR-015, FR-018, FR-037
  findAccountForInvite(groupId: Id, identifier: string): Promise<AccountMatch | null>; // busca exata (FR-017)
  sendDirectInvite(groupId: Id, profileId: Id, role: Role): Promise<DirectInvite>;
  listMyPendingDirectInvites(): Promise<DirectInvite[]>;
  respondDirectInvite(inviteId: Id, accept: boolean): Promise<void>;
}

interface ModalityConfigPort {
  getConfig(groupId: Id, groupModalityId: Id): Promise<GroupModalityConfig>;
  updateConfig(groupId: Id, groupModalityId: Id, change: ConfigChange): Promise<GroupModalityConfig>;
  // ConfigChange já traz, calculadas pelo domínio, as notas convertidas/criadas (R5);
  // a implementação aplica tudo numa transação e valida permissão e limites (FR-025 a FR-030).
}

interface DeletionPort {
  requestDeletion(groupId: Id, target: { kind: 'group' } | { kind: 'group_modality'; groupModalityId: Id }): Promise<DeletionRequest>;
  listPendingDeletions(groupId: Id): Promise<DeletionRequest[]>;  // FR-033
  respondDeletion(requestId: Id, decision: 'confirm' | 'refuse'): Promise<DeletionRequest>; // FR-032, FR-034
  cancelDeletion(requestId: Id): Promise<void>;                    // só o solicitante
}
```

## Códigos de erro (`DomainError.code`)

| Código | Quando |
|---|---|
| `INVALID_CREDENTIALS` | login falhou (mensagem genérica — FR-004) |
| `EMAIL_TAKEN` / `USERNAME_TAKEN` | conflito de identificador (FR-002) |
| `VALIDATION_FAILED` | dados inválidos (inclui campo e motivo) |
| `NOT_A_MEMBER` | acesso a grupo de que não participa (FR-023) |
| `FORBIDDEN` | ação permitida só a organizadores |
| `LAST_ORGANIZER` | rebaixar/sair/remover o último organizador (FR-010) |
| `SOLE_ORGANIZER` | excluir conta sendo único organizador (lista os grupos) |
| `INVITE_INVALID` | link revogado, inexistente ou de grupo excluído (FR-016) |
| `MEMBER_REMOVED` | removido tentando entrar por link (FR-018) |
| `ALREADY_MEMBER` | convite direto para quem já é membro ativo |
| `ONLY_MODALITY` | excluir a única modalidade do grupo (FR-035) |
| `DELETION_PENDING` | já existe pedido pendente para o mesmo alvo |
