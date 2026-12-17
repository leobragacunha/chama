// Hooks de grupo para as telas (T054), sobre a GroupPort (src/data/ports.ts).
//
// As telas não chamam a porta direto (research R4): passam por estes hooks. O TanStack Query guarda
// as respostas em cache (para trocar de página sem esperar de novo) e cuida de "carregando…" e erro.
//   leituras  → useQuery    (useAvailableModalities, useMyGroups, useGroup)
//   escritas  → useMutation (useCreateGroup, useUpdateGroup), que atualizam o cache ao terminar
//
// As chaves do cache levam o id da CONTA LOGADA: se outra pessoa entrar no mesmo aparelho, ela
// nunca vê, nem por um instante, os grupos guardados da conta anterior. Sem sessão, nada é buscado.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { GroupDetail, GroupPort, Id } from '@/data/ports';
import { getDataPorts } from '@/data';
import { useSessionState } from '@/app/session/context';

/** Chaves do cache de grupos. Tudo de uma conta fica debaixo de ['groups', userId]. */
export const groupKeys = {
  all: (userId: Id | null) => ['groups', userId] as const,
  mine: (userId: Id | null) => ['groups', userId, 'mine'] as const,
  detail: (userId: Id | null, groupId: Id) => ['groups', userId, 'detail', groupId] as const,
  // O catálogo é igual para todos, mas só quem está logado pode lê-lo (RLS).
  availableModalities: (userId: Id | null) => ['groups', userId, 'available-modalities'] as const,
};

/** O catálogo muda raramente (só por migração): não precisa ser buscado de novo a cada tela. */
const CATALOG_STALE_TIME_MS = 60 * 60 * 1000;

function groups(): GroupPort {
  return getDataPorts().groups;
}

/** Id da conta logada, ou null enquanto a sessão carrega / sem login. */
function useUserId(): Id | null {
  const state = useSessionState();
  return state.status === 'signed_in' ? state.session.userId : null;
}

/** Modalidades que podem ser escolhidas ao criar um grupo (MVP: só futsal — FR-008). */
export function useAvailableModalities() {
  const userId = useUserId();
  return useQuery({
    queryKey: groupKeys.availableModalities(userId),
    queryFn: () => groups().listAvailableModalities(),
    enabled: userId !== null,
    staleTime: CATALOG_STALE_TIME_MS,
  });
}

/** Grupos de que participo, com o meu papel (FR-024). */
export function useMyGroups() {
  const userId = useUserId();
  return useQuery({
    queryKey: groupKeys.mine(userId),
    queryFn: () => groups().listMyGroups(),
    enabled: userId !== null,
  });
}

/** Um grupo, visto por um membro ativo. Não membro → erro NOT_A_MEMBER (FR-023). */
export function useGroup(groupId: Id) {
  const userId = useUserId();
  return useQuery({
    queryKey: groupKeys.detail(userId, groupId),
    queryFn: () => groups().getGroup(groupId),
    enabled: userId !== null,
  });
}

/**
 * Cria um grupo (FR-007, FR-009). Ao terminar, o grupo criado já entra no cache (a página do
 * grupo abre sem nova busca) e a lista "meus grupos" é marcada para ser buscada de novo.
 */
export function useCreateGroup() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<GroupPort['createGroup']>[0]) => groups().createGroup(input),
    onSuccess: (group) => rememberGroup(queryClient, userId, group),
  });
}

/** Edita nome e descrição (só organizadores; jogador → FORBIDDEN). Atualiza o cache ao terminar. */
export function useUpdateGroup(groupId: Id) {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Parameters<GroupPort['updateGroup']>[1]) =>
      groups().updateGroup(groupId, patch),
    onSuccess: (group) => rememberGroup(queryClient, userId, group),
  });
}

/** Guarda o grupo devolvido pela escrita e pede nova busca da lista (o nome pode ter mudado). */
function rememberGroup(
  queryClient: ReturnType<typeof useQueryClient>,
  userId: Id | null,
  group: GroupDetail,
) {
  queryClient.setQueryData(groupKeys.detail(userId, group.id), group);
  return queryClient.invalidateQueries({ queryKey: groupKeys.mine(userId) });
}
