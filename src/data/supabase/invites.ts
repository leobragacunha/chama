// InvitePort com o Supabase — links (T062) e convite direto (T079). Contrato: src/data/ports.ts e
// contracts/data-layer.md. Testes: tests/integration/invites/invite-links.test.ts (T058) e
// tests/integration/membership/direct-invites.test.ts (T073).
//
// LINKS: gerar, revogar, prévia e aceite passam pelas RPCs da 0017 (T061), que aplicam as regras no
// banco e recusam com 'chama:<CÓDIGO>' (o tradutor de erros transforma em DomainError). A listagem
// lê a tabela direto: o RLS (invite_links_select_organizers) só mostra os links a organizadores.
//
// CONVITE DIRETO: tudo pelas RPCs da 0019 (T077). Até a lista do convidado é RPC: ele precisa do
// nome do grupo, mas o RLS não o deixa ler `groups` (princípio V).
import type {
  AccountMatch,
  DirectInvite,
  Id,
  InviteLink,
  InvitePort,
  InvitePreview,
} from '@/data/ports';
import { DomainError } from '@/domain/errors';
import type { ChamaSupabaseClient } from './client';
import type { Json } from './database.types';
import { translateError } from './errors';
import { readMyRole } from './memberships';

export function createSupabaseInvites(getClient: () => ChamaSupabaseClient): InvitePort {
  return {
    async createInviteLink(groupId) {
      const { data, error } = await getClient().rpc('create_invite_link', {
        p_group_id: groupId,
      });
      if (error) throw translateError(error); // jogador → FORBIDDEN; não membro → NOT_A_MEMBER
      return toInviteLink(data);
    },

    async listInviteLinks(groupId) {
      const client = getClient();
      // O RLS devolveria uma lista VAZIA a quem não é organizador, como se o grupo não tivesse
      // links. Conferir o papel antes dá o motivo certo (como no GroupPort.updateGroup).
      await assertOrganizer(client, groupId);

      const { data, error } = await client
        .from('invite_links')
        .select('id, token, created_at, revoked_at')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false });
      if (error) throw translateError(error);
      return data.map(toInviteLink);
    },

    async revokeInviteLink(groupId, linkId) {
      const { error } = await getClient().rpc('revoke_invite_link', {
        p_group_id: groupId,
        p_link_id: linkId,
      });
      if (error) throw translateError(error);
    },

    async previewInvite(token) {
      const { data, error } = await getClient().rpc('preview_invite', { p_token: token });
      if (error) throw translateError(error); // INVITE_INVALID / MEMBER_REMOVED
      return toInvitePreview(data);
    },

    async acceptInviteLink(token) {
      const { data, error } = await getClient().rpc('accept_invite_link', { p_token: token });
      if (error) throw translateError(error); // INVITE_INVALID / MEMBER_REMOVED
      return toAcceptResult(data);
    },

    async findAccountForInvite(groupId, identifier) {
      const { data, error } = await getClient().rpc('find_account_for_invite', {
        p_group_id: groupId,
        p_identifier: identifier,
      });
      if (error) throw translateError(error); // jogador → FORBIDDEN; não membro → NOT_A_MEMBER
      return toAccountMatch(data);
    },

    async sendDirectInvite(groupId, profileId, role) {
      const client = getClient();
      const { data, error } = await client.rpc('send_direct_invite', {
        p_group_id: groupId,
        p_profile_id: profileId,
        p_role: role,
      });
      if (error) throw translateError(error); // ALREADY_MEMBER, FORBIDDEN, NOT_A_MEMBER

      // A RPC devolve só o convite; o nome do grupo vem da tabela (o organizador a lê pelo RLS).
      const { data: group, error: groupError } = await client
        .from('groups')
        .select('name')
        .eq('id', data.group_id)
        .single();
      if (groupError) throw translateError(groupError);

      return toDirectInvite({ ...data, group_name: group.name });
    },

    async listMyPendingDirectInvites() {
      const { data, error } = await getClient().rpc('list_my_pending_direct_invites');
      if (error) throw translateError(error);
      return data.map(toDirectInvite);
    },

    async respondDirectInvite(inviteId, accept) {
      const { error } = await getClient().rpc('respond_direct_invite', {
        p_invite_id: inviteId,
        p_accept: accept,
      });
      if (error) throw translateError(error); // INVITE_INVALID, ALREADY_MEMBER
    },
  };
}

/** Não membro → NOT_A_MEMBER; membro que não é organizador → FORBIDDEN. */
async function assertOrganizer(client: ChamaSupabaseClient, groupId: Id): Promise<void> {
  if ((await readMyRole(client, groupId)) !== 'organizer') throw new DomainError('FORBIDDEN');
}

function toInviteLink(row: {
  id: string;
  token: string;
  created_at: string;
  revoked_at: string | null;
}): InviteLink {
  return { id: row.id, token: row.token, createdAt: row.created_at, revokedAt: row.revoked_at };
}

// As RPCs de prévia e de aceite devolvem JSON, que o TypeScript não conhece por dentro. A resposta
// é conferida campo a campo: um formato inesperado é bug (no banco ou aqui) e vira erro, em vez de
// seguir adiante com dados pela metade.

function toInvitePreview(data: Json): InvitePreview {
  if (isRecord(data) && typeof data.group_name === 'string') {
    const groupName = data.group_name;
    switch (data.viewer) {
      case 'signed_out':
      case 'can_join':
      case 'can_rejoin':
        return { groupName, viewer: data.viewer };
      case 'already_member':
        if (typeof data.group_id === 'string') {
          return { groupName, viewer: 'already_member', groupId: data.group_id };
        }
    }
  }
  throw new Error('preview_invite devolveu uma resposta em formato inesperado.');
}

function toAcceptResult(data: Json): { groupId: Id; reactivated: boolean } {
  if (
    isRecord(data) &&
    typeof data.group_id === 'string' &&
    typeof data.reactivated === 'boolean'
  ) {
    return { groupId: data.group_id, reactivated: data.reactivated };
  }
  throw new Error('accept_invite_link devolveu uma resposta em formato inesperado.');
}

/** Nenhuma conta com esse e-mail ou nome de usuário: null (é resposta prevista, não erro). */
function toAccountMatch(data: Json): AccountMatch | null {
  if (data === null) return null;
  if (isRecord(data) && typeof data.profile_id === 'string' && typeof data.name === 'string') {
    // O bucket de fotos ainda não existe (T089); a T091 converte avatar_path em endereço.
    return { profileId: data.profile_id, name: data.name, avatarUrl: null };
  }
  throw new Error('find_account_for_invite devolveu uma resposta em formato inesperado.');
}

function toDirectInvite(row: {
  id: string;
  group_id: string;
  group_name: string;
  role: DirectInvite['role'];
  status: DirectInvite['status'];
  created_at: string;
}): DirectInvite {
  return {
    id: row.id,
    groupId: row.group_id,
    groupName: row.group_name,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
  };
}

function isRecord(value: Json): value is { [key: string]: Json | undefined } {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
