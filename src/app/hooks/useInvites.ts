// Hooks de convite por link para as telas (T063 convite, T065 links do grupo), sobre a InvitePort
// (src/data/ports.ts).
// Mesmo padrão de useGroups.ts: as telas não chamam a porta direto (research R4).
//
// A prévia é a única leitura do app aberta a quem NÃO está logado: o visitante precisa ver o nome do
// grupo antes de criar a conta. Por isso ela é buscada também sem sessão, e a chave do cache leva o
// id da conta (ou null): ao entrar ou trocar de conta, a prévia é buscada de novo, já com a situação
// da conta nova (pode entrar, pode voltar, já é membro).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Id, InvitePort } from '@/data/ports';
import { getDataPorts } from '@/data';
import { groupKeys } from '@/app/hooks/useGroups';
import { useSessionState } from '@/app/session/context';

export const inviteKeys = {
  preview: (userId: Id | null, token: string) => ['invites', userId, 'preview', token] as const,
  links: (userId: Id | null, groupId: Id) => ['invites', userId, 'links', groupId] as const,
};

function invites(): InvitePort {
  return getDataPorts().invites;
}

/** Id da conta logada, ou null enquanto a sessão carrega / sem login. */
function useUserId(): Id | null {
  const session = useSessionState();
  return session.status === 'signed_in' ? session.session.userId : null;
}

/** Links do grupo, do mais novo ao mais antigo (só organizadores; jogador → FORBIDDEN). */
export function useInviteLinks(groupId: Id) {
  const userId = useUserId();
  return useQuery({
    queryKey: inviteKeys.links(userId, groupId),
    queryFn: () => invites().listInviteLinks(groupId),
    enabled: userId !== null,
  });
}

/** Gera um link novo (FR-013). Ao terminar, a lista de links é buscada de novo. */
export function useCreateInviteLink(groupId: Id) {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => invites().createInviteLink(groupId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inviteKeys.links(userId, groupId) }),
  });
}

/** Revoga um link (FR-013); os outros continuam valendo. Ao terminar, a lista é buscada de novo. */
export function useRevokeInviteLink(groupId: Id) {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (linkId: Id) => invites().revokeInviteLink(groupId, linkId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inviteKeys.links(userId, groupId) }),
  });
}

/**
 * O que a página do convite mostra: nome do grupo e situação de quem abriu o link.
 * Link inválido → erro INVITE_INVALID; removido → MEMBER_REMOVED (FR-016, FR-018).
 */
export function useInvitePreview(token: string) {
  const session = useSessionState();
  const userId = useUserId();
  return useQuery({
    queryKey: inviteKeys.preview(userId, token),
    queryFn: () => invites().previewInvite(token),
    // Espera saber se há sessão: senão buscaria como visitante e logo de novo como a conta.
    enabled: session.status !== 'loading',
  });
}

/**
 * Entra no grupo pelo link (FR-014, FR-037). Ao terminar, tudo que estava guardado dos grupos da
 * conta é buscado de novo: a lista "meus grupos" ganhou um grupo.
 */
export function useAcceptInvite() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (token: string) => invites().acceptInviteLink(token),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: groupKeys.all(userId) }),
  });
}
