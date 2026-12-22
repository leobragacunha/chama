// MembershipPort com o Supabase — lista e detalhe de membros (T067); papéis, remoção e edição de
// participação (T078). Contrato: src/data/ports.ts e contracts/data-layer.md. Testes:
// tests/integration/membership/member-port.test.ts, roles-removal.test.ts (T072) e
// participation.test.ts (T074).
//
// LER: direto nas tabelas, com o RLS decidindo o que cada pessoa vê (0009: só membros ativos leem
// os vínculos, perfis e notas do grupo). Duas regras ficam AQUI, porque o RLS não as cobre:
//   - quem não é membro ativo recebe NOT_A_MEMBER (o RLS só devolveria uma lista vazia);
//   - a lista mostra só os vínculos ATIVOS. O RLS deixa ler também os inativos, de propósito: o
//     histórico de partidas vai precisar deles (decisão da T066).
//
// ALTERAR: só pelas RPCs da 0018 (set_member_role, remove_member, update_participation). Quem pode,
// o último organizador e a validação das notas são decididos lá; o adaptador só traduz nomes
// (camelCase ↔ snake_case) e erros (chama:<CÓDIGO> → DomainError).
//
// O e-mail nunca é pedido ao banco: a coluna profiles.email nem é liberada para leitura (T024).
//
// Sair do grupo é da US6: lança um erro de DESENVOLVIMENTO que diz a tarefa, como os marcadores
// de src/data/supabase/index.ts.
import type { Id, MemberDetail, MembershipPort, MemberSummary, Role } from '@/data/ports';
import { DomainError } from '@/domain/errors';
import type { ChamaSupabaseClient } from './client';
import { translateError } from './errors';
import { readMyProfileId } from './groups';

// Colunas públicas do perfil (as que a T024 libera para leitura).
const PROFILE_COLUMNS = 'id, name, username, avatar_path';

export function createSupabaseMemberships(getClient: () => ChamaSupabaseClient): MembershipPort {
  const port: MembershipPort = {
    async listMembers(groupId) {
      const client = getClient();
      await readMyRole(client, groupId);

      const { data, error } = await client
        .from('memberships')
        .select(
          `id, role, profile:profiles ( ${PROFILE_COLUMNS} ),
           member_modality_profiles ( is_unrated )`,
        )
        .eq('group_id', groupId)
        .eq('status', 'active');
      if (error) throw translateError(error);

      return data
        .map((row) => toMemberSummary(row.id, row.role, row.profile, row.member_modality_profiles))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    },

    async getMember(groupId, membershipId) {
      const client = getClient();
      await readMyRole(client, groupId);

      const { data, error } = await client
        .from('memberships')
        .select(
          `id, role, joined_at,
           profile:profiles ( ${PROFILE_COLUMNS} ),
           member_modality_profiles (
             id, group_modality_id, position, is_unrated,
             ratings (
               attribute_id, value, updated_by, updated_at,
               attribute:group_modality_attributes ( key, sort_order )
             )
           )`,
        )
        .eq('id', membershipId)
        .eq('group_id', groupId)
        .eq('status', 'active')
        .maybeSingle();
      if (error) throw translateError(error);
      // Inativo, de outro grupo ou inexistente: a mesma resposta (não revela se o vínculo existe).
      if (!data) throw new DomainError('NOT_A_MEMBER');

      const detail: MemberDetail = {
        ...toMemberSummary(data.id, data.role, data.profile, data.member_modality_profiles),
        joinedAt: data.joined_at,
        modalityProfiles: data.member_modality_profiles.map((profile) => ({
          memberModalityProfileId: profile.id,
          groupModalityId: profile.group_modality_id,
          position: profile.position,
          isUnrated: profile.is_unrated,
          ratings: [...profile.ratings]
            .sort((a, b) => a.attribute.sort_order - b.attribute.sort_order)
            .map((rating) => ({
              attributeId: rating.attribute_id,
              attributeKey: rating.attribute.key,
              value: rating.value,
              updatedBy: rating.updated_by,
              updatedAt: rating.updated_at,
            })),
        })),
      };
      return detail;
    },

    async setRole(groupId, membershipId, role) {
      const { error } = await getClient().rpc('set_member_role', {
        p_group_id: groupId,
        p_membership_id: membershipId,
        p_role: role,
      });
      if (error) throw translateError(error);
    },

    async removeMember(groupId, membershipId) {
      const { error } = await getClient().rpc('remove_member', {
        p_group_id: groupId,
        p_membership_id: membershipId,
      });
      if (error) throw translateError(error);
    },

    leaveGroup: notImplemented('leaveGroup', 'T085'),

    async updateParticipation(groupId, membershipId, input) {
      const { error } = await getClient().rpc('update_participation', {
        p_group_id: groupId,
        p_membership_id: membershipId,
        p_group_modality_id: input.groupModalityId,
        // Ausente = não mexe (a RPC trata o parâmetro omitido como nulo).
        p_position: input.position,
        p_ratings: input.ratings?.map((rating) => ({
          attribute_id: rating.attributeId,
          value: rating.value,
        })),
      });
      if (error) throw translateError(error);

      // A RPC não devolve o membro: lê o detalhe já atualizado, pelo mesmo caminho da tela.
      return port.getMember(groupId, membershipId);
    },
  };
  return port;
}

/**
 * O papel de quem está logado no grupo. Quem não é membro ATIVO (nunca participou, saiu, foi
 * removido, ou o grupo não existe) recebe NOT_A_MEMBER, sem revelar qual é o caso (FR-023).
 */
export async function readMyRole(client: ChamaSupabaseClient, groupId: Id): Promise<Role> {
  const myProfileId = await readMyProfileId(client);
  if (!myProfileId) throw new DomainError('NOT_A_MEMBER');

  const { data, error } = await client
    .from('memberships')
    .select('role')
    .eq('group_id', groupId)
    .eq('profile_id', myProfileId)
    .eq('status', 'active')
    .maybeSingle();
  if (error) throw translateError(error);
  if (!data) throw new DomainError('NOT_A_MEMBER');
  return data.role;
}

interface ProfileRow {
  id: string;
  name: string | null;
  username: string | null;
  avatar_path: string | null;
}

function toMemberSummary(
  membershipId: Id,
  role: Role,
  profile: ProfileRow,
  modalityProfiles: { is_unrated: boolean }[],
): MemberSummary {
  return {
    membershipId,
    profileId: profile.id,
    // Só contas excluídas ficam sem nome, e elas nunca têm vínculo ativo (FR-036).
    name: profile.name ?? '',
    username: profile.username,
    // O bucket de fotos ainda não existe (T089); a T091 converte o caminho em endereço.
    avatarUrl: null,
    role,
    // "Não avaliado" em alguma modalidade do grupo (FR-028).
    isUnrated: modalityProfiles.some((modalityProfile) => modalityProfile.is_unrated),
  };
}

/** Método de outra história, ainda não implementado: erro de desenvolvimento, não DomainError. */
function notImplemented(method: string, task: string): () => never {
  return () => {
    throw new Error(`MembershipPort.${method} ainda não implementado (${task}).`);
  };
}
