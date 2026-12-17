// InvitePort com o Supabase — parte de links (T062). Contrato: src/data/ports.ts e
// contracts/data-layer.md. Testes: tests/integration/invites/invite-links.test.ts (T058).
//
// Gerar, revogar, prévia e aceite passam pelas RPCs da 0017 (T061), que aplicam as regras no banco
// e recusam com 'chama:<CÓDIGO>' (o tradutor de erros transforma em DomainError). A listagem lê a
// tabela direto: o RLS (invite_links_select_organizers) só mostra os links a organizadores.
//
// O convite direto (US5) ainda não existe: os métodos lançam um erro de DESENVOLVIMENTO que diz a
// tarefa que vai implementá-los, como os marcadores de src/data/supabase/index.ts.
import type { Id, InviteLink, InvitePort, InvitePreview } from '@/data/ports';
import { DomainError } from '@/domain/errors';
import type { ChamaSupabaseClient } from './client';
import type { Json } from './database.types';
import { translateError } from './errors';
import { readMyProfileId } from './groups';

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

    findAccountForInvite: notImplemented('findAccountForInvite'),
    sendDirectInvite: notImplemented('sendDirectInvite'),
    listMyPendingDirectInvites: notImplemented('listMyPendingDirectInvites'),
    respondDirectInvite: notImplemented('respondDirectInvite'),
  };
}

/** Não membro → NOT_A_MEMBER; membro que não é organizador → FORBIDDEN. */
async function assertOrganizer(client: ChamaSupabaseClient, groupId: Id): Promise<void> {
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
  if (data.role !== 'organizer') throw new DomainError('FORBIDDEN');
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

function isRecord(value: Json): value is { [key: string]: Json | undefined } {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Método do convite direto (US5), ainda não implementado: erro de desenvolvimento, não DomainError. */
function notImplemented(method: string): () => never {
  return () => {
    throw new Error(`InvitePort.${method} ainda não implementado (T079).`);
  };
}
