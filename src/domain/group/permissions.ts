// Regras de permissão no grupo (T075). Testes: tests/unit/domain/group/permissions.test.ts (T071).
// Referências: FR-006, FR-019, FR-020, FR-021, FR-026, spec US5.
//
// Funções puras, usadas pela interface para decidir o que mostrar (ex.: detalhe do membro, T080).
// Quem garante de verdade é o banco (RPCs da T076 e RLS); os testes de integração (T072, T074)
// conferem que o banco recusa o mesmo que estas regras.
//
// Fora daqui, porque depende de OUTROS membros ou do estado do alvo:
//   - "o último organizador não é rebaixado nem removido" (LAST_ORGANIZER): gatilho da 0010;
//   - promover quem já é organizador, remover quem não é membro ativo: RPCs e transitions.ts.
import type { Role } from '@/domain/membership/transitions';

/** Ações no grupo que dependem do papel de quem age. */
export type GroupAction =
  | 'promote' // FR-019
  | 'demote' // FR-019
  | 'remove_member' // FR-021
  | 'edit_participation' // FR-020
  | 'configure_modality'; // FR-026

// Tabela ação → papéis autorizados. O `Record` obriga toda ação nova a declarar quem pode fazê-la:
// esquecer uma ação aqui é erro de compilação, e não uma permissão negada (ou concedida) por acaso.
const allowedRoles: Record<GroupAction, readonly Role[]> = {
  promote: ['organizer'],
  demote: ['organizer'],
  remove_member: ['organizer'],
  edit_participation: ['organizer'],
  configure_modality: ['organizer'],
};

/** Diz se quem tem este papel pode fazer esta ação, considerando só o papel de quem age. */
export function canPerform(role: Role, action: GroupAction): boolean {
  return allowedRoles[action].includes(role);
}

/**
 * Dados de conta (nome, e-mail, nome de usuário, foto) só são editados pela própria pessoa, qualquer
 * que seja o papel dela (FR-006). Nem um organizador edita os de outro membro (FR-020).
 */
export function canEditAccountData(actorProfileId: string, targetProfileId: string): boolean {
  return actorProfileId === targetProfileId;
}
