// GroupPort com o Supabase (T053). Contrato: src/data/ports.ts e contracts/data-layer.md.
// Testes: tests/integration/groups/create-group.test.ts (T050) e group-port.test.ts (T121).
//
// Criação por RPC (create_group, 0015 — transação no banco). Leitura e edição de nome/descrição
// direto nas tabelas, com o RLS decidindo o que cada pessoa vê e altera (0009: só membros ativos
// leem um grupo; só organizadores editam).
//
// O próprio papel no grupo (myRole) vem do próprio vínculo (memberships), achado pelo id do próprio
// perfil, que a RPC my_profile_id (0016) informa — a API não expõe profiles.auth_user_id.
import type { GroupDetail, GroupPort, Id } from '@/data/ports';
import { DomainError } from '@/domain/errors';
import { validateCreateGroup, validateUpdateGroup } from '@/domain/group/validation';
import type { ChamaSupabaseClient } from './client';
import { translateError } from './errors';

export function createSupabaseGroups(getClient: () => ChamaSupabaseClient): GroupPort {
  return {
    async listAvailableModalities() {
      // O RLS (modalities_select_available) já esconde as indisponíveis; o filtro aqui deixa a
      // regra explícita no adaptador, sem depender só da política.
      const { data, error } = await getClient()
        .from('modalities')
        .select('id, key, name')
        .eq('is_available', true)
        .order('name');
      if (error) throw translateError(error);
      return data;
    },

    async createGroup(input) {
      // Valida e normaliza aqui também (e não só no formulário), como o AuthPort.signUp. A RPC
      // valida de novo: o banco é a defesa final.
      const validation = validateCreateGroup(input);
      if (!validation.success) {
        throw new DomainError('VALIDATION_FAILED', { details: { issues: validation.issues } });
      }
      const { name, description, modalityId } = validation.data;
      const client = getClient();

      const { data: groupId, error } = await client.rpc('create_group', {
        p_name: name,
        p_modality_id: modalityId,
        ...(description === undefined ? {} : { p_description: description }),
      });
      if (error) throw translateError(error); // modalidade indisponível → VALIDATION_FAILED

      return readGroupDetail(client, groupId);
    },

    async listMyGroups() {
      const client = getClient();
      const myProfileId = await readMyProfileId(client);
      if (!myProfileId) return []; // conta excluída: não participa de nada

      // Só os vínculos ATIVOS: quem saiu ou foi removido não vê mais o grupo (FR-023).
      const { data, error } = await client
        .from('memberships')
        .select('role, group:groups ( id, name )')
        .eq('profile_id', myProfileId)
        .eq('status', 'active');
      if (error) throw translateError(error);

      return data
        .map(({ role, group }) => ({ id: group.id, name: group.name, myRole: role }))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    },

    async getGroup(groupId) {
      return readGroupDetail(getClient(), groupId);
    },

    async updateGroup(groupId, patch) {
      const validation = validateUpdateGroup(patch);
      if (!validation.success) {
        throw new DomainError('VALIDATION_FAILED', { details: { issues: validation.issues } });
      }
      const client = getClient();

      // Antes de gravar, quem sou no grupo: não membro → NOT_A_MEMBER; jogador → FORBIDDEN.
      // (O RLS sozinho não diria nada: um UPDATE barrado pela política só não encontra a linha.)
      const current = await readGroupDetail(client, groupId);
      if (current.myRole !== 'organizer') throw new DomainError('FORBIDDEN');
      if (Object.keys(validation.data).length === 0) return current; // nada a mudar

      const { data: updated, error } = await client
        .from('groups')
        .update(validation.data)
        .eq('id', groupId)
        .select('id');
      if (error) throw translateError(error);
      // Nenhuma linha: deixou de ser organizador entre a leitura e a gravação.
      if (updated.length === 0) throw new DomainError('FORBIDDEN');

      return readGroupDetail(client, groupId);
    },
  };
}

/** Id do perfil de quem está logado (RPC my_profile_id, 0016); nulo se a conta foi excluída. */
export async function readMyProfileId(client: ChamaSupabaseClient): Promise<Id | null> {
  const { data, error } = await client.rpc('my_profile_id');
  if (error) throw translateError(error);
  return data;
}

/**
 * O grupo como um membro ativo o vê, com o próprio papel. Sem vínculo ativo (ou sem perfil),
 * NOT_A_MEMBER — o RLS nem deixaria ler o grupo (FR-023).
 */
async function readGroupDetail(client: ChamaSupabaseClient, groupId: Id): Promise<GroupDetail> {
  const myProfileId = await readMyProfileId(client);
  if (!myProfileId) throw new DomainError('NOT_A_MEMBER');

  const { data, error } = await client
    .from('memberships')
    .select(
      `role,
       group:groups (
         id, name, description, created_at,
         group_modalities ( id, modality:modalities ( id, key, name ) )
       )`,
    )
    .eq('group_id', groupId)
    .eq('profile_id', myProfileId)
    .eq('status', 'active')
    .maybeSingle();
  if (error) throw translateError(error);
  if (!data?.group) throw new DomainError('NOT_A_MEMBER');

  const { group } = data;
  return {
    id: group.id,
    name: group.name,
    description: group.description,
    myRole: data.role,
    modalities: group.group_modalities
      .map((groupModality) => ({
        groupModalityId: groupModality.id,
        modality: groupModality.modality,
      }))
      .sort((a, b) => a.modality.name.localeCompare(b.modality.name, 'pt-BR')),
    createdAt: group.created_at,
  };
}
