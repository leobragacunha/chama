// T071 — Testes de unidade das regras de permissão no grupo (escritos ANTES do código: devem falhar
// até a T075). Referências: FR-006, FR-019, FR-020, FR-021, FR-026, spec US5 (cenários 3, 5 e 6).
//
// Contrato esperado da T075 (src/domain/group/permissions.ts, funções puras):
//   GroupAction = 'promote' | 'demote' | 'remove_member' | 'edit_participation' | 'configure_modality'
//   canPerform(role, action)                              decide só pelo papel de quem age
//   canEditAccountData(actorProfileId, targetProfileId)  dados de conta: só o próprio, qualquer papel
//
// Para que serve: a interface (T080, detalhe do membro) usa estas funções para decidir o que
// mostrar. Quem garante de verdade é o banco (RPCs da T076 e RLS); estes testes fixam a regra num
// lugar só, e os testes de integração (T072, T074) conferem que o banco recusa o mesmo.
//
// Fora daqui, porque depende de OUTROS membros ou do estado do alvo:
//   - "o último organizador não é rebaixado nem removido" (LAST_ORGANIZER): gatilho da 0010 (T072);
//   - promover quem já é organizador, remover quem não é membro ativo: RPCs (T076) e transitions.ts.
import { describe, expect, it } from 'vitest';
import { canEditAccountData, canPerform, type GroupAction } from '@/domain/group/permissions';

const organizerOnlyActions: GroupAction[] = [
  'promote', // FR-019
  'demote', // FR-019
  'remove_member', // FR-021
  'edit_participation', // FR-020
  'configure_modality', // FR-026
];

describe('canPerform — o que cada papel pode fazer no grupo', () => {
  it.each(organizerOnlyActions)('organizador pode: %s', (action) => {
    expect(canPerform('organizer', action)).toBe(true);
  });

  it.each(organizerOnlyActions)('jogador não pode: %s', (action) => {
    expect(canPerform('player', action)).toBe(false);
  });
});

describe('canEditAccountData — dados de conta (nome, e-mail, nome de usuário, foto)', () => {
  const me = 'profile-me';
  const other = 'profile-other';

  it('cada pessoa edita os próprios dados de conta (FR-006)', () => {
    expect(canEditAccountData(me, me)).toBe(true);
  });

  it('ninguém edita os dados de conta de outra pessoa, nem um organizador do grupo dela (FR-020)', () => {
    expect(canEditAccountData(me, other)).toBe(false);
  });
});
