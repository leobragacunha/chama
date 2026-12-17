// Transições de estado do membro (T060). Testes: tests/unit/domain/membership/transitions.test.ts
// (T057). Referências: FR-014 a FR-018, FR-021, FR-036, FR-037, data-model (memberships).
//
//   (convite aceito) ──► active ──sair──► inactive(left) ──link válido──► active
//                          ├──remover──► inactive(removed) ──convite direto aceito──► active
//                          └──conta excluída──► inactive(account_deleted)  (definitivo)
//
// Funções puras: recebem o estado atual e devolvem o próximo, sem alterar o que receberam.
// Transição proibida lança DomainError, com o mesmo código que as RPCs do banco usam.
//
// Quem garante estas regras de verdade é o banco (RPCs); o app não chama estas funções. Elas são o
// GABARITO: os testes de integração (T058, T072, T073, T083, T088) conferem que o banco chega ao
// mesmo resultado, então mudar a regra só no SQL (ou só aqui) faz um teste falhar.
// O que depende de OUTROS membros ("o último organizador não sai") fica só no banco (0010).
import { DomainError } from '@/domain/errors';

/** Papel do membro no grupo. Reexportado por src/data/ports.ts, pois faz parte do contrato. */
export type Role = 'organizer' | 'player';

/**
 * Situação de uma pessoa num grupo. O inativo não tem papel: quem volta recebe o papel da nova
 * entrada, e não o que tinha antes (FR-037).
 */
export type MembershipState =
  | { status: 'active'; role: Role }
  | { status: 'inactive'; reason: 'left' | 'removed' | 'account_deleted' };

/** Entrar por link de convite, sempre como jogador. `null` = nunca participou do grupo. */
export function joinByLink(current: MembershipState | null): MembershipState {
  if (current?.status === 'active') return current; // já é membro: nada muda (FR-015)
  if (current?.reason === 'removed') throw new DomainError('MEMBER_REMOVED'); // FR-018
  assertAccountExists(current);
  return { status: 'active', role: 'player' };
}

/** Aceitar convite direto, com o papel do convite. Desfaz o bloqueio de quem foi removido (FR-018). */
export function joinByDirectInvite(current: MembershipState | null, role: Role): MembershipState {
  if (current?.status === 'active') throw new DomainError('ALREADY_MEMBER');
  assertAccountExists(current);
  return { status: 'active', role };
}

/** Sair por conta própria. */
export function leaveGroup(current: MembershipState): MembershipState {
  assertActive(current);
  return { status: 'inactive', reason: 'left' };
}

/** Ser removido por um organizador. */
export function removeFromGroup(current: MembershipState): MembershipState {
  assertActive(current);
  return { status: 'inactive', reason: 'removed' };
}

/**
 * Excluir a conta encerra qualquer participação, inclusive as já inativas (FR-036, research R9).
 * Por isso o estado atual não é consultado. O tipo ainda pede o estado, para manter a forma das
 * outras transições e impedir a chamada para quem nunca participou (`null`).
 */
export const closeByAccountDeletion: (current: MembershipState) => MembershipState = () => ({
  status: 'inactive',
  reason: 'account_deleted',
});

/** Só quem está ativo sai ou é removido: senão o motivo, que decide a volta por link, seria trocado. */
function assertActive(current: MembershipState): void {
  if (current.status !== 'active') throw new DomainError('NOT_A_MEMBER');
}

/** Conta excluída é definitiva: não volta por nenhum convite (FR-036). */
function assertAccountExists(current: MembershipState | null): void {
  if (current?.status === 'inactive' && current.reason === 'account_deleted') {
    throw new DomainError('FORBIDDEN');
  }
}
