// T058 — Testes de integração dos links de convite (escritos ANTES do código: falham até a T061 e a
// T062). Referências: FR-013 a FR-016, FR-018, FR-023, FR-028, FR-037, research R8,
// constituição (princípio V), contracts/data-layer.md (InvitePort),
// contracts/routes-and-functions.md (accept_invite_link).
//
// O que está sendo testado: o ADAPTADOR InvitePort (src/data/supabase/invites.ts, T062) falando com
// o Supabase LOCAL de verdade, inclusive as RPCs da T061. Como na T050, os testes passam pelo
// adaptador, que transforma as recusas do banco em códigos do domínio, com clientes LOGADOS (RLS
// valendo). O cliente de serviço só PREPARA (vínculos, links) e OBSERVA o que ficou gravado.
//
// Exceção: a privacidade do `preview_invite` é testada DIRETO na RPC, sem o adaptador. Qualquer um
// pode chamar a RPC sem passar pelo app, então é a resposta crua que não pode vazar nada.
//
// Contrato esperado da T062:
//   createSupabaseInvites(() => client) → InvitePort   (mesmo padrão de createSupabaseGroups)
//
// Contrato esperado da T061 (só o que os testes enxergam direto):
//   preview_invite(p_token text) → jsonb  { group_name, viewer } e, só para quem já é membro,
//       também group_id. Executável por visitantes (anon) e logados. Link revogado ou inexistente
//       → erro 'chama:INVITE_INVALID', sem dados; removido → 'chama:MEMBER_REMOVED'.
//   accept_invite_link(p_token text): só para logados (visitante recebe "permissão negada").
//   Gerar ou revogar link: jogador → FORBIDDEN; quem não é membro → NOT_A_MEMBER.
//
// GABARITO (decidido em 2026-12-17): o resultado esperado de cada entrada pelo link (situação final
// ou código de recusa) vem de `joinByLink` do domínio (src/domain/membership/transitions.ts), não
// de valores escritos à mão. Assim o SQL e o domínio não podem divergir sem um teste falhar. O que
// o domínio não sabe (se o link é válido) continua escrito à mão.
//
// Preparação: o Auth local limita logins (30 a cada 5 minutos para a suíte inteira), então as 5
// contas são criadas UMA vez. O isolamento vem dos grupos: cada bloco cria os PRÓPRIOS grupos e
// links, e uma conta pode estar em situações diferentes em grupos diferentes. Nos blocos em que
// alguém entra no grupo, a entrada acontece UMA vez no beforeAll e os casos só leem o resultado.
//
// Nada de futsal fixo: o esperado é lido da configuração do próprio grupo.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSupabaseGroups } from '@/data/supabase/groups';
import { createSupabaseInvites } from '@/data/supabase/invites';
import { isDomainError } from '@/domain/errors';
import { joinByLink, type MembershipState } from '@/domain/membership/transitions';
import { defaultRating } from '@/domain/modality/scale';
import {
  anonClient,
  cleanupTestData,
  createTestUser,
  serviceClient,
  type TestUser,
} from '../helpers/supabase';

afterAll(cleanupTestData);

let organizer: TestUser;
let player: TestUser;
let outsider: TestUser;
let leftUser: TestUser;
let removedUser: TestUser;
let futsalId: string;

beforeAll(async () => {
  [organizer, player, outsider, leftUser, removedUser] = await Promise.all([
    createTestUser(),
    createTestUser(),
    createTestUser(),
    createTestUser(),
    createTestUser(),
  ]);
  const { data, error } = await serviceClient()
    .from('modalities')
    .select('id')
    .eq('key', 'futsal')
    .single();
  if (error) throw new Error(`Futsal não está no catálogo: ${error.message}`);
  futsalId = data.id;
});

// ---------------------------------------------------------------------------------------------
// Apoio
// ---------------------------------------------------------------------------------------------

function invitesOf(user: TestUser) {
  return createSupabaseInvites(() => user.client);
}

/** Visitante sem login, como quem abre o link sem ter conta. */
function anonInvites() {
  return createSupabaseInvites(() => anonClient());
}

/** Grupo novo, criado pela conta pelo adaptador de grupos (T053, já coberto pela T050). */
async function newGroup(owner: TestUser = organizer) {
  const group = await createSupabaseGroups(() => owner.client).createGroup({
    name: `Grupo ${crypto.randomUUID().slice(0, 8)}`,
    modalityId: futsalId,
  });
  return group.id;
}

const BASE62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** Token no formato do banco (base62), sorteado pelo teste. */
function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => BASE62[byte % BASE62.length]).join('');
}

/** Link gravado direto no banco (preparação: não depende do create_invite_link em teste). */
async function insertLink(groupId: string, options: { revoked?: boolean } = {}) {
  const token = randomToken();
  const { data, error } = await serviceClient()
    .from('invite_links')
    .insert({
      group_id: groupId,
      token,
      created_by: organizer.profileId,
      revoked_at: options.revoked ? new Date().toISOString() : null,
    })
    .select('id, token')
    .single();
  if (error) throw new Error(`Falha ao criar link: ${error.message}`);
  return data;
}

async function revokedAtOf(linkId: string) {
  const { data, error } = await serviceClient()
    .from('invite_links')
    .select('revoked_at')
    .eq('id', linkId)
    .single();
  if (error) throw new Error(`Falha ao ler link: ${error.message}`);
  return data.revoked_at;
}

/** A modalidade do grupo e seus atributos, em ordem (o grupo de teste tem uma só modalidade). */
async function groupModalityOf(groupId: string) {
  const admin = serviceClient();
  const { data: modality, error } = await admin
    .from('group_modalities')
    .select('id, scale_min, scale_max, default_rating_pct')
    .eq('group_id', groupId)
    .single();
  if (error) throw new Error(`Falha ao ler group_modalities: ${error.message}`);
  const { data: attributes, error: attributesError } = await admin
    .from('group_modality_attributes')
    .select('id, position')
    .eq('group_modality_id', modality.id)
    .order('sort_order');
  if (attributesError) throw new Error(`Falha ao ler atributos: ${attributesError.message}`);
  return { ...modality, attributes };
}

/** Põe a conta no grupo na situação informada (preparação, pelo cliente de serviço). */
async function addMember(groupId: string, user: TestUser, state: MembershipState) {
  const row =
    state.status === 'active'
      ? { role: state.role, status: 'active' as const }
      : {
          status: 'inactive' as const,
          inactive_reason: state.reason,
          left_at: new Date().toISOString(),
        };
  const { data, error } = await serviceClient()
    .from('memberships')
    .insert({ group_id: groupId, profile_id: user.profileId, ...row })
    .select('id')
    .single();
  if (error) throw new Error(`Falha ao adicionar membro: ${error.message}`);
  return data.id;
}

/**
 * Ex-membro com participação na modalidade JÁ AVALIADA: notas no máximo da escala (diferentes da
 * nota padrão) e sem a marca "não avaliado". É o que precisa ser preservado na volta (FR-037).
 */
async function addFormerMemberWithRatings(groupId: string, user: TestUser) {
  const admin = serviceClient();
  const membershipId = await addMember(groupId, user, { status: 'inactive', reason: 'left' });
  const modality = await groupModalityOf(groupId);
  const { data: profile, error } = await admin
    .from('member_modality_profiles')
    .insert({
      membership_id: membershipId,
      group_modality_id: modality.id,
      position: modality.attributes[0]!.position,
      is_unrated: false,
    })
    .select('id')
    .single();
  if (error) throw new Error(`Falha ao criar participação: ${error.message}`);
  const ratings = await admin.from('ratings').insert(
    modality.attributes.map((attribute) => ({
      member_modality_profile_id: profile.id,
      attribute_id: attribute.id,
      value: modality.scale_max,
    })),
  );
  if (ratings.error) throw new Error(`Falha ao criar notas: ${ratings.error.message}`);
  return { membershipId, ratingValue: modality.scale_max };
}

async function membershipRowsOf(groupId: string, profileId: string) {
  const { data, error } = await serviceClient()
    .from('memberships')
    .select('id, role, status, inactive_reason')
    .eq('group_id', groupId)
    .eq('profile_id', profileId);
  if (error) throw new Error(`Falha ao ler memberships: ${error.message}`);
  return data;
}

/** A situação da conta no grupo, no formato do domínio (`null` = nunca participou). */
async function membershipStateOf(groupId: string, profileId: string) {
  const [row, ...extra] = await membershipRowsOf(groupId, profileId);
  if (extra.length > 0) throw new Error('Mais de um vínculo para a mesma conta e grupo');
  if (!row) return null;
  return row.status === 'active'
    ? { status: 'active', role: row.role }
    : { status: 'inactive', reason: row.inactive_reason };
}

/** Participações na modalidade (com as notas) da conta no grupo. */
async function modalityProfilesOf(groupId: string, profileId: string) {
  const [membership] = await membershipRowsOf(groupId, profileId);
  if (!membership) throw new Error('A conta não tem vínculo com o grupo');
  const { data, error } = await serviceClient()
    .from('member_modality_profiles')
    .select('id, group_modality_id, position, is_unrated, ratings(attribute_id, value, updated_by)')
    .eq('membership_id', membership.id);
  if (error) throw new Error(`Falha ao ler participações: ${error.message}`);
  return data;
}

type Outcome = { state: unknown } | { refused: string };

/** O que o DOMÍNIO diz que deve acontecer (o gabarito). */
function domainOutcome(transition: () => MembershipState): Outcome {
  try {
    return { state: transition() };
  } catch (error) {
    if (isDomainError(error)) return { refused: error.code };
    throw error;
  }
}

/** O que o BANCO fez quando a conta aceitou o link: a situação final ou o código da recusa. */
async function acceptOutcome(user: TestUser, token: string, groupId: string): Promise<Outcome> {
  try {
    await invitesOf(user).acceptInviteLink(token);
  } catch (error) {
    if (isDomainError(error)) return { refused: error.code };
    throw error;
  }
  return { state: await membershipStateOf(groupId, user.profileId) };
}

/** O que `acceptInviteLink` devolve (contracts/data-layer.md). */
type AcceptResult = { groupId: string; reactivated: boolean };

function refusal(code: string) {
  return { name: 'DomainError', code };
}

// ---------------------------------------------------------------------------------------------
// Gerar, listar e revogar links (FR-013)
// ---------------------------------------------------------------------------------------------

describe('createInviteLink — só organizadores geram links', () => {
  let groupId: string;

  beforeAll(async () => {
    groupId = await newGroup();
    await addMember(groupId, player, { status: 'active', role: 'player' });
  });

  it('organizador gera um link ativo do grupo', async () => {
    const link = await invitesOf(organizer).createInviteLink(groupId);

    const { data } = await serviceClient()
      .from('invite_links')
      .select('group_id, revoked_at')
      .eq('id', link.id)
      .single();
    expect(data).toEqual({ group_id: groupId, revoked_at: null });
  });

  it('o token tem pelo menos 128 bits: 22 ou mais caracteres base62 (R8)', async () => {
    const link = await invitesOf(organizer).createInviteLink(groupId);

    expect(link.token).toMatch(/^[A-Za-z0-9]{22,}$/);
  });

  it('cada link gerado tem um token diferente (vários links por grupo)', async () => {
    const first = await invitesOf(organizer).createInviteLink(groupId);
    const second = await invitesOf(organizer).createInviteLink(groupId);

    expect(second.token).not.toBe(first.token);
  });

  it('jogador não gera link: FORBIDDEN', async () => {
    await expect(invitesOf(player).createInviteLink(groupId)).rejects.toMatchObject(
      refusal('FORBIDDEN'),
    );
  });

  it('quem não é membro não gera link: NOT_A_MEMBER', async () => {
    await expect(invitesOf(outsider).createInviteLink(groupId)).rejects.toMatchObject(
      refusal('NOT_A_MEMBER'),
    );
  });
});

describe('listInviteLinks — os links do grupo', () => {
  let groupId: string;
  let activeLinkId: string;
  let revokedLinkId: string;

  beforeAll(async () => {
    groupId = await newGroup();
    await addMember(groupId, player, { status: 'active', role: 'player' });
    activeLinkId = (await insertLink(groupId)).id;
    revokedLinkId = (await insertLink(groupId, { revoked: true })).id;
  });

  it('organizador vê todos os links do grupo, inclusive os revogados', async () => {
    const links = await invitesOf(organizer).listInviteLinks(groupId);

    expect(links.map((link) => link.id).sort()).toEqual([activeLinkId, revokedLinkId].sort());
  });

  it('jogador não vê os links: FORBIDDEN', async () => {
    await expect(invitesOf(player).listInviteLinks(groupId)).rejects.toMatchObject(
      refusal('FORBIDDEN'),
    );
  });
});

describe('revokeInviteLink — revogar um link', () => {
  let groupId: string;

  beforeAll(async () => {
    groupId = await newGroup();
    await addMember(groupId, player, { status: 'active', role: 'player' });
  });

  it('organizador revoga o link: ele passa a ter data de revogação', async () => {
    const link = await insertLink(groupId);

    await invitesOf(organizer).revokeInviteLink(groupId, link.id);

    expect(await revokedAtOf(link.id)).not.toBeNull();
  });

  it('revogar um link não afeta os outros links do grupo', async () => {
    const revoked = await insertLink(groupId);
    const other = await insertLink(groupId);

    await invitesOf(organizer).revokeInviteLink(groupId, revoked.id);

    expect(await revokedAtOf(other.id)).toBeNull();
  });

  it('jogador não revoga link: FORBIDDEN', async () => {
    const link = await insertLink(groupId);

    await expect(invitesOf(player).revokeInviteLink(groupId, link.id)).rejects.toMatchObject(
      refusal('FORBIDDEN'),
    );
  });

  it('organizador de outro grupo não revoga o link: NOT_A_MEMBER', async () => {
    const otherGroupId = await newGroup(player);
    const link = await insertLink(otherGroupId);

    await expect(
      invitesOf(organizer).revokeInviteLink(otherGroupId, link.id),
    ).rejects.toMatchObject(refusal('NOT_A_MEMBER'));
  });
});

// ---------------------------------------------------------------------------------------------
// Prévia do convite: o que a página de confirmação mostra (FR-014, FR-016, FR-023)
// ---------------------------------------------------------------------------------------------

describe('previewInvite — a situação de quem abriu o link', () => {
  let groupId: string;
  let groupName: string;
  let token: string;
  let revokedToken: string;

  beforeAll(async () => {
    groupId = await newGroup();
    const { data } = await serviceClient().from('groups').select('name').eq('id', groupId).single();
    groupName = data!.name;
    await addMember(groupId, player, { status: 'active', role: 'player' });
    await addMember(groupId, leftUser, { status: 'inactive', reason: 'left' });
    await addMember(groupId, removedUser, { status: 'inactive', reason: 'removed' });
    token = (await insertLink(groupId)).token;
    revokedToken = (await insertLink(groupId, { revoked: true })).token;
  });

  it('visitante sem login vê o nome do grupo e que precisa entrar ou se cadastrar', async () => {
    expect(await anonInvites().previewInvite(token)).toEqual({ groupName, viewer: 'signed_out' });
  });

  it('logado que nunca participou vê o nome do grupo e que pode entrar', async () => {
    expect(await invitesOf(outsider).previewInvite(token)).toEqual({
      groupName,
      viewer: 'can_join',
    });
  });

  it('quem saiu vê que pode voltar (FR-018)', async () => {
    expect(await invitesOf(leftUser).previewInvite(token)).toEqual({
      groupName,
      viewer: 'can_rejoin',
    });
  });

  it('quem já é membro vê que já participa, com o id do grupo para ir até ele (FR-015)', async () => {
    expect(await invitesOf(player).previewInvite(token)).toEqual({
      groupName,
      viewer: 'already_member',
      groupId,
    });
  });

  it('quem foi removido recebe MEMBER_REMOVED (FR-018)', async () => {
    await expect(invitesOf(removedUser).previewInvite(token)).rejects.toMatchObject(
      refusal('MEMBER_REMOVED'),
    );
  });

  it('link revogado: INVITE_INVALID (FR-016)', async () => {
    await expect(invitesOf(outsider).previewInvite(revokedToken)).rejects.toMatchObject(
      refusal('INVITE_INVALID'),
    );
  });

  it('link que não existe: INVITE_INVALID (FR-016)', async () => {
    await expect(invitesOf(outsider).previewInvite(randomToken())).rejects.toMatchObject(
      refusal('INVITE_INVALID'),
    );
  });
});

describe('preview_invite — a resposta crua só tem o nome do grupo (princípio V, FR-023)', () => {
  let groupName: string;
  let token: string;
  let revokedToken: string;

  beforeAll(async () => {
    const groupId = await newGroup();
    const { data } = await serviceClient().from('groups').select('name').eq('id', groupId).single();
    groupName = data!.name;
    token = (await insertLink(groupId)).token;
    revokedToken = (await insertLink(groupId, { revoked: true })).token;
  });

  it('para um visitante, devolve só o nome do grupo e a situação dele: nenhum membro, nota ou configuração', async () => {
    const { data } = await anonClient().rpc('preview_invite', { p_token: token });

    expect(data).toEqual({ group_name: groupName, viewer: 'signed_out' });
  });

  it('para um logado que não é membro, devolve só o nome do grupo e a situação dele', async () => {
    const { data } = await outsider.client.rpc('preview_invite', { p_token: token });

    expect(data).toEqual({ group_name: groupName, viewer: 'can_join' });
  });

  it('link revogado não devolve dados, só o erro INVITE_INVALID', async () => {
    const { data, error } = await anonClient().rpc('preview_invite', { p_token: revokedToken });

    expect({ data, message: error?.message }).toEqual({
      data: null,
      message: 'chama:INVITE_INVALID',
    });
  });
});

// ---------------------------------------------------------------------------------------------
// Aceitar o link (FR-014, FR-015, FR-018, FR-028, FR-037)
// ---------------------------------------------------------------------------------------------

describe('acceptInviteLink — quem nunca participou entra', () => {
  let groupId: string;
  let result: AcceptResult;

  beforeAll(async () => {
    groupId = await newGroup();
    const { token } = await insertLink(groupId);
    result = await invitesOf(outsider).acceptInviteLink(token);
  });

  it('a situação final é a que o domínio prevê: membro ativo como jogador', async () => {
    expect({ state: await membershipStateOf(groupId, outsider.profileId) }).toEqual(
      domainOutcome(() => joinByLink(null)),
    );
  });

  it('devolve o grupo e que não foi uma volta (reactivated = false)', () => {
    expect(result).toEqual({ groupId, reactivated: false });
  });

  it('cria a participação na modalidade do grupo, marcada como "não avaliado" (FR-028)', async () => {
    const modality = await groupModalityOf(groupId);
    const profiles = await modalityProfilesOf(groupId, outsider.profileId);

    expect(
      profiles.map(({ group_modality_id, is_unrated }) => ({ group_modality_id, is_unrated })),
    ).toEqual([{ group_modality_id: modality.id, is_unrated: true }]);
  });

  it('a posição da participação vem da configuração do grupo', async () => {
    const modality = await groupModalityOf(groupId);
    const [profile] = await modalityProfilesOf(groupId, outsider.profileId);

    expect(modality.attributes.map((attribute) => attribute.position)).toContain(profile?.position);
  });

  it('cria uma nota para cada atributo da modalidade do grupo', async () => {
    const modality = await groupModalityOf(groupId);
    const [profile] = await modalityProfilesOf(groupId, outsider.profileId);

    expect(profile?.ratings.map((rating) => rating.attribute_id).sort()).toEqual(
      modality.attributes.map((attribute) => attribute.id).sort(),
    );
  });

  it('todas as notas são a nota padrão do domínio para a configuração do grupo (FR-028)', async () => {
    const modality = await groupModalityOf(groupId);
    const [profile] = await modalityProfilesOf(groupId, outsider.profileId);

    const expected = defaultRating(modality.default_rating_pct, {
      min: modality.scale_min,
      max: modality.scale_max,
    });
    expect(new Set(profile?.ratings.map((rating) => rating.value))).toEqual(new Set([expected]));
  });

  it('a auditoria registra as notas iniciais com o motivo member_joined (princípio V)', async () => {
    const [profile] = await modalityProfilesOf(groupId, outsider.profileId);
    const { data } = await serviceClient()
      .from('rating_changes')
      .select('reason')
      .eq('member_modality_profile_id', profile!.id);

    expect(data?.length).toBeGreaterThan(0);
    expect(new Set(data?.map((change) => change.reason))).toEqual(new Set(['member_joined']));
  });

  it('depois de entrar, a pessoa passa a ver o grupo (RLS)', async () => {
    const { data } = await outsider.client.from('groups').select('id').eq('id', groupId);

    expect(data).toEqual([{ id: groupId }]);
  });
});

describe('acceptInviteLink — quem saiu volta com o perfil preservado (FR-018, FR-037)', () => {
  let groupId: string;
  let former: { membershipId: string; ratingValue: number };
  let result: AcceptResult;

  beforeAll(async () => {
    groupId = await newGroup();
    former = await addFormerMemberWithRatings(groupId, leftUser);
    const { token } = await insertLink(groupId);
    result = await invitesOf(leftUser).acceptInviteLink(token);
  });

  it('a situação final é a que o domínio prevê: volta como jogador', async () => {
    expect({ state: await membershipStateOf(groupId, leftUser.profileId) }).toEqual(
      domainOutcome(() => joinByLink({ status: 'inactive', reason: 'left' })),
    );
  });

  it('devolve que foi uma volta (reactivated = true)', () => {
    expect(result).toEqual({ groupId, reactivated: true });
  });

  it('reativa o MESMO vínculo, sem criar outro', async () => {
    const rows = await membershipRowsOf(groupId, leftUser.profileId);

    expect(rows.map((row) => row.id)).toEqual([former.membershipId]);
  });

  it('as notas dadas antes de sair são preservadas', async () => {
    const [profile] = await modalityProfilesOf(groupId, leftUser.profileId);

    expect(new Set(profile?.ratings.map((rating) => rating.value))).toEqual(
      new Set([former.ratingValue]),
    );
  });

  it('continua avaliado: a marca "não avaliado" não volta', async () => {
    const profiles = await modalityProfilesOf(groupId, leftUser.profileId);

    expect(profiles.map((profile) => profile.is_unrated)).toEqual([false]);
  });
});

describe('acceptInviteLink — quem já é membro não ganha outro vínculo (FR-015)', () => {
  let groupId: string;
  let result: AcceptResult;

  beforeAll(async () => {
    groupId = await newGroup();
    const { token } = await insertLink(groupId);
    result = await invitesOf(organizer).acceptInviteLink(token);
  });

  it('a situação é a que o domínio prevê: nada muda, o organizador continua organizador', async () => {
    expect({ state: await membershipStateOf(groupId, organizer.profileId) }).toEqual(
      domainOutcome(() => joinByLink({ status: 'active', role: 'organizer' })),
    );
  });

  it('continua com um único vínculo no grupo', async () => {
    expect(await membershipRowsOf(groupId, organizer.profileId)).toHaveLength(1);
  });

  it('devolve o grupo, para o app levar até ele, e que não foi uma volta', () => {
    expect(result).toEqual({ groupId, reactivated: false });
  });
});

describe('acceptInviteLink — recusas', () => {
  let groupId: string;
  let token: string;
  let revokedToken: string;

  beforeAll(async () => {
    groupId = await newGroup();
    await addMember(groupId, removedUser, { status: 'inactive', reason: 'removed' });
    token = (await insertLink(groupId)).token;
    revokedToken = (await insertLink(groupId, { revoked: true })).token;
  });

  it('quem foi removido é recusado com o código que o domínio prevê: MEMBER_REMOVED', async () => {
    expect(await acceptOutcome(removedUser, token, groupId)).toEqual(
      domainOutcome(() => joinByLink({ status: 'inactive', reason: 'removed' })),
    );
  });

  it('a recusa mantém o removido como removido', async () => {
    await invitesOf(removedUser)
      .acceptInviteLink(token)
      .catch(() => undefined); // o motivo da recusa é conferido no caso anterior

    expect(await membershipStateOf(groupId, removedUser.profileId)).toEqual({
      status: 'inactive',
      reason: 'removed',
    });
  });

  it('link revogado: INVITE_INVALID (FR-016)', async () => {
    await expect(invitesOf(outsider).acceptInviteLink(revokedToken)).rejects.toMatchObject(
      refusal('INVITE_INVALID'),
    );
  });

  it('a recusa por link revogado não cria vínculo', async () => {
    await invitesOf(outsider)
      .acceptInviteLink(revokedToken)
      .catch(() => undefined); // o motivo da recusa é conferido no caso anterior

    expect(await membershipRowsOf(groupId, outsider.profileId)).toEqual([]);
  });

  it('link que não existe: INVITE_INVALID (FR-016)', async () => {
    await expect(invitesOf(outsider).acceptInviteLink(randomToken())).rejects.toMatchObject(
      refusal('INVITE_INVALID'),
    );
  });

  it('link de um grupo excluído: INVITE_INVALID (FR-016)', async () => {
    const deletedGroupId = await newGroup();
    const link = await insertLink(deletedGroupId);
    await serviceClient().from('groups').delete().eq('id', deletedGroupId);

    await expect(invitesOf(outsider).acceptInviteLink(link.token)).rejects.toMatchObject(
      refusal('INVITE_INVALID'),
    );
  });

  it('visitante sem login não consegue aceitar: permissão negada pelo banco', async () => {
    const { error } = await anonClient().rpc('accept_invite_link', { p_token: token });

    expect(error?.code).toBe('42501'); // insufficient_privilege
  });
});
