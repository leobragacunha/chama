// T057 — Testes de unidade das transições de estado do membro (escritos ANTES do código: devem
// falhar até a T060). Referências: FR-014, FR-015, FR-017, FR-018, FR-021, FR-036, FR-037,
// research R8 e R9, data-model (memberships, "Transições de estado").
//
//   (convite aceito) ──► active ──sair──► inactive(left) ──link válido──► active
//                          ├──remover──► inactive(removed) ──convite direto aceito──► active
//                          └──conta excluída──► inactive(account_deleted)  (definitivo)
//
// Contrato esperado da T060 (funções puras: recebem o estado atual e devolvem o próximo):
//   MembershipState = { status: 'active', role } | { status: 'inactive', reason }
//     `null` = nunca participou do grupo.
//     O inativo não guarda papel: quem volta recebe o papel da nova entrada (FR-037).
//
//   joinByLink(current | null)               entra como jogador
//   joinByDirectInvite(current | null, role) entra com o papel definido no convite
//   leaveGroup(current)                      sai por conta própria
//   removeFromGroup(current)                 é removido por um organizador
//   closeByAccountDeletion(current)          encerra a participação de quem excluiu a conta
//
// Transição proibida lança DomainError, com o mesmo código que as RPCs do banco vão usar:
//   MEMBER_REMOVED  removido tentando voltar por link
//   ALREADY_MEMBER  convite direto para quem já é membro ativo
//   NOT_A_MEMBER    sair ou ser removido sem ser membro ativo
//   FORBIDDEN       conta excluída tentando entrar (mesmo código de create_group sem perfil ativo)
//
// Fora daqui, porque uma transição só enxerga UM membro:
//   - "o último organizador não sai" depende dos outros membros: é o gatilho da migração 0010;
//   - quem pode remover quem, e se o link está ativo: decisão das RPCs (testes de integração).
import { describe, expect, it } from 'vitest';
import {
  closeByAccountDeletion,
  joinByDirectInvite,
  joinByLink,
  leaveGroup,
  removeFromGroup,
  type MembershipState,
} from '@/domain/membership/transitions';

const activePlayer: MembershipState = { status: 'active', role: 'player' };
const activeOrganizer: MembershipState = { status: 'active', role: 'organizer' };
const left: MembershipState = { status: 'inactive', reason: 'left' };
const removed: MembershipState = { status: 'inactive', reason: 'removed' };
const accountDeleted: MembershipState = { status: 'inactive', reason: 'account_deleted' };

/** Confere que a transição foi recusada por ESTE motivo, e não por um erro qualquer. */
function expectRefusal(transition: () => unknown, code: string) {
  expect(transition).toThrow(expect.objectContaining({ name: 'DomainError', code }));
}

describe('joinByLink — entrar por link de convite', () => {
  it('quem nunca participou entra como jogador (FR-014)', () => {
    expect(joinByLink(null)).toEqual(activePlayer);
  });

  it('quem saiu por conta própria volta como jogador (FR-018, FR-037)', () => {
    expect(joinByLink(left)).toEqual(activePlayer);
  });

  it('organizador que abre o link continua organizador: nada muda (FR-015)', () => {
    expect(joinByLink(activeOrganizer)).toEqual(activeOrganizer);
  });

  it('quem foi removido não volta por link (FR-018)', () => {
    expectRefusal(() => joinByLink(removed), 'MEMBER_REMOVED');
  });

  it('conta excluída é definitiva: não volta por link (FR-036)', () => {
    expectRefusal(() => joinByLink(accountDeleted), 'FORBIDDEN');
  });
});

describe('joinByDirectInvite — aceitar convite direto', () => {
  it('quem nunca participou entra com o papel do convite (FR-017)', () => {
    expect(joinByDirectInvite(null, 'organizer')).toEqual(activeOrganizer);
  });

  it('quem saiu volta com o papel do convite (FR-037)', () => {
    expect(joinByDirectInvite(left, 'organizer')).toEqual(activeOrganizer);
  });

  it('quem foi removido pode voltar: o convite direto desfaz o bloqueio (FR-018)', () => {
    expect(joinByDirectInvite(removed, 'player')).toEqual(activePlayer);
  });

  it('quem já é membro ativo não entra de novo', () => {
    expectRefusal(() => joinByDirectInvite(activePlayer, 'organizer'), 'ALREADY_MEMBER');
  });

  it('conta excluída é definitiva: não volta por convite direto (FR-036)', () => {
    expectRefusal(() => joinByDirectInvite(accountDeleted, 'player'), 'FORBIDDEN');
  });
});

describe('leaveGroup — sair do grupo', () => {
  it('membro ativo que sai fica inativo com o motivo "left" (FR-021, FR-037)', () => {
    expect(leaveGroup(activePlayer)).toEqual(left);
  });

  it('removido não pode "sair": isso trocaria o motivo e liberaria a volta por link', () => {
    expectRefusal(() => leaveGroup(removed), 'NOT_A_MEMBER');
  });
});

describe('removeFromGroup — remover um membro', () => {
  it('membro ativo removido fica inativo com o motivo "removed" (FR-021, FR-037)', () => {
    expect(removeFromGroup(activePlayer)).toEqual(removed);
  });

  it('organizador é removido direto, sem precisar ser rebaixado antes (FR-021)', () => {
    expect(removeFromGroup(activeOrganizer)).toEqual(removed);
  });

  it('quem já saiu não pode ser removido: isso bloquearia a volta por link', () => {
    expectRefusal(() => removeFromGroup(left), 'NOT_A_MEMBER');
  });
});

describe('closeByAccountDeletion — excluir a conta', () => {
  it('encerra a participação ativa (FR-036)', () => {
    expect(closeByAccountDeletion(activePlayer)).toEqual(accountDeleted);
  });

  it('encerra também a participação de quem já tinha saído (R9: todas as participações)', () => {
    expect(closeByAccountDeletion(left)).toEqual(accountDeleted);
  });

  it('encerra também a participação de quem tinha sido removido (R9: todas as participações)', () => {
    expect(closeByAccountDeletion(removed)).toEqual(accountDeleted);
  });
});
