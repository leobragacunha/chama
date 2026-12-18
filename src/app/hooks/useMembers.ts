// Hooks de membros para as telas (T068), sobre a MembershipPort (src/data/ports.ts).
// Mesmo padrão de useGroups.ts: as telas não chamam a porta direto (research R4).
//
// As chaves do cache ficam DEBAIXO de groupKeys.all(userId): tudo que mexe nos grupos da conta e
// manda buscar de novo ['groups', userId] (ex.: entrar por convite, useAcceptInvite) também atualiza
// a lista de membros, sem código a mais. E, como em useGroups, a chave leva o id da conta logada.
import { useQuery } from '@tanstack/react-query';
import type { Id, MembershipPort } from '@/data/ports';
import { getDataPorts } from '@/data';
import { groupKeys } from '@/app/hooks/useGroups';
import { useSessionState } from '@/app/session/context';

export const memberKeys = {
  list: (userId: Id | null, groupId: Id) => [...groupKeys.all(userId), 'members', groupId] as const,
  detail: (userId: Id | null, groupId: Id, membershipId: Id) =>
    [...groupKeys.all(userId), 'members', groupId, membershipId] as const,
};

function memberships(): MembershipPort {
  return getDataPorts().membership;
}

/** Id da conta logada, ou null enquanto a sessão carrega / sem login. */
function useUserId(): Id | null {
  const state = useSessionState();
  return state.status === 'signed_in' ? state.session.userId : null;
}

/** Membros ativos do grupo, com o papel de cada um (FR-022). Não membro → NOT_A_MEMBER. */
export function useMembers(groupId: Id) {
  const userId = useUserId();
  return useQuery({
    queryKey: memberKeys.list(userId, groupId),
    queryFn: () => memberships().listMembers(groupId),
    enabled: userId !== null,
  });
}

/** Um membro ativo, com participação e notas (princípio V: notas visíveis a todos os membros). */
export function useMember(groupId: Id, membershipId: Id) {
  const userId = useUserId();
  return useQuery({
    queryKey: memberKeys.detail(userId, groupId, membershipId),
    queryFn: () => memberships().getMember(groupId, membershipId),
    enabled: userId !== null,
  });
}
