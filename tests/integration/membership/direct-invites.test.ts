// T073 — Testes de integração do convite direto (escritos ANTES do código: falham até a T077 e a
// T079). Referências: FR-017, FR-018, FR-023, FR-037, spec US5 (cenário 1 e casos de borda),
// research R8, constituição (princípio V), contracts/data-layer.md (InvitePort),
// contracts/routes-and-functions.md (find_account_for_invite, respond_direct_invite).
//
// O que está sendo testado: o ADAPTADOR InvitePort (src/data/supabase/invites.ts, T079) falando com
// o Supabase LOCAL de verdade, inclusive as RPCs da T077. Como na T058, os testes passam pelo
// adaptador com clientes LOGADOS (RLS valendo); o cliente de serviço só PREPARA e OBSERVA.
//
// Exceção: a privacidade da busca é testada DIRETO na RPC, sem o adaptador. Qualquer organizador
// pode chamar a RPC sem passar pelo app, então é a resposta crua que não pode vazar nada.
//
// Contrato esperado da T077 (só o que os testes enxergam direto):
//   find_account_for_invite(p_group_id uuid, p_identifier text) → jsonb
//       { profile_id, name, avatar_path } da conta cujo e-mail OU nome de usuário é IGUAL ao
//       informado (sem diferenciar maiúsculas, como no cadastro); nenhuma correspondência → null.
//       Conta excluída não tem teste aqui: o banco a obriga a apagar e-mail e nome de usuário
//       (restrição `profiles_active_or_anonymized`, 0002), então não há o que a busca encontrar.
//   Buscar e enviar: jogador → FORBIDDEN; quem não é membro → NOT_A_MEMBER (como create_invite_link).
//   Enviar para quem já é membro ativo → ALREADY_MEMBER (caso de borda da spec).
//   Reenviar com convite pendente (decidido em 2026-12-21): devolve o MESMO convite, com o papel
//       do envio mais recente. O banco já impede dois pendentes (índice da 0005).
//   Responder convite que não é seu, inexistente ou já respondido → INVITE_INVALID (a mesma
//       resposta: não revela se o convite existe).
//
// GABARITO (decidido em 2026-12-17): o resultado esperado ao ACEITAR (situação final ou código de
// recusa) vem de `joinByDirectInvite` do domínio (src/domain/membership/transitions.ts), como na
// T058. O que o domínio não sabe (de quem é o convite, se ainda está pendente) é escrito à mão.
//
// Preparação: só as 4 contas que AGEM fazem login (limite de logins do Auth local); as contas
// procuradas existem só como dados. Os convites que um caso responde são gravados direto no banco
// (não dependem do send_direct_invite em teste), cada um num grupo PRÓPRIO. Quando um bloco confere
// várias coisas da mesma resposta, ela acontece UMA vez no beforeAll e os casos só leem.
//
// Nada de futsal fixo: o esperado é lido da configuração do próprio grupo.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Role } from '@/data/ports';
import { createSupabaseGroups } from '@/data/supabase/groups';
import { createSupabaseInvites } from '@/data/supabase/invites';
import { isDomainError } from '@/domain/errors';
import { joinByDirectInvite, type MembershipState } from '@/domain/membership/transitions';
import { cleanupTestData, createTestUser, serviceClient, type TestUser } from '../helpers/supabase';

afterAll(cleanupTestData);

let organizer: TestUser;
let player: TestUser;
let outsider: TestUser;
let invitee: TestUser;
let target: TestUser;
let futsalId: string;

beforeAll(async () => {
  [organizer, player, outsider, invitee, target] = await Promise.all([
    createTestUser(),
    createTestUser(),
    createTestUser(),
    createTestUser(),
    createTestUser({ signIn: false }),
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

function refusal(code: string) {
  return { name: 'DomainError', code };
}

/** Grupo novo, criado pelo organizador (create_group, já coberto pela T050). */
async function newGroup() {
  const group = await createSupabaseGroups(() => organizer.client).createGroup({
    name: `Grupo ${crypto.randomUUID().slice(0, 8)}`,
    modalityId: futsalId,
  });
  return { id: group.id, name: group.name };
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

/** Convite gravado direto no banco (preparação: não depende do send_direct_invite em teste). */
async function insertInvite(
  groupId: string,
  user: TestUser,
  role: Role,
  status: 'pending' | 'declined' = 'pending',
) {
  const { data, error } = await serviceClient()
    .from('direct_invites')
    .insert({
      group_id: groupId,
      invitee_profile_id: user.profileId,
      role,
      invited_by: organizer.profileId,
      status,
    })
    .select('id')
    .single();
  if (error) throw new Error(`Falha ao criar convite: ${error.message}`);
  return data.id;
}

async function inviteRowsOf(groupId: string, profileId: string) {
  const { data, error } = await serviceClient()
    .from('direct_invites')
    .select('id, role, status, invited_by')
    .eq('group_id', groupId)
    .eq('invitee_profile_id', profileId);
  if (error) throw new Error(`Falha ao ler convites: ${error.message}`);
  return data;
}

async function inviteStatusOf(inviteId: string) {
  const { data, error } = await serviceClient()
    .from('direct_invites')
    .select('status')
    .eq('id', inviteId)
    .single();
  if (error) throw new Error(`Falha ao ler convite: ${error.message}`);
  return data.status;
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

type Outcome = { state: unknown } | { refused: string };

/** O que o DOMÍNIO diz que deve acontecer ao aceitar (o gabarito). */
function domainOutcome(transition: () => MembershipState): Outcome {
  try {
    return { state: transition() };
  } catch (error) {
    if (isDomainError(error)) return { refused: error.code };
    throw error;
  }
}

/** O que o BANCO fez quando o convidado aceitou: a situação final ou o código da recusa. */
async function acceptOutcome(groupId: string, inviteId: string): Promise<Outcome> {
  try {
    await invitesOf(invitee).respondDirectInvite(inviteId, true);
  } catch (error) {
    if (isDomainError(error)) return { refused: error.code };
    throw error;
  }
  return { state: await membershipStateOf(groupId, invitee.profileId) };
}

/** A modalidade do grupo e seus atributos, em ordem (o grupo de teste tem uma só modalidade). */
async function groupModalityOf(groupId: string) {
  const admin = serviceClient();
  const { data: modality, error } = await admin
    .from('group_modalities')
    .select('id, scale_max')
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

/** Participações na modalidade (com as notas) da conta no grupo. */
async function modalityProfilesOf(groupId: string, profileId: string) {
  const [membership] = await membershipRowsOf(groupId, profileId);
  if (!membership) throw new Error('A conta não tem vínculo com o grupo');
  const { data, error } = await serviceClient()
    .from('member_modality_profiles')
    .select('group_modality_id, is_unrated, ratings(attribute_id, value)')
    .eq('membership_id', membership.id);
  if (error) throw new Error(`Falha ao ler participações: ${error.message}`);
  return data;
}

// ---------------------------------------------------------------------------------------------
// Busca exata (FR-017, R8)
// ---------------------------------------------------------------------------------------------

describe('findAccountForInvite — o organizador acha uma conta pela busca EXATA', () => {
  let groupId: string;

  beforeAll(async () => {
    groupId = (await newGroup()).id;
    await addMember(groupId, player, { status: 'active', role: 'player' });
  });

  it('acha pelo e-mail completo', async () => {
    expect(await invitesOf(organizer).findAccountForInvite(groupId, target.email)).toEqual({
      profileId: target.profileId,
      name: target.name,
      avatarUrl: null,
    });
  });

  it('acha pelo nome de usuário completo', async () => {
    const found = await invitesOf(organizer).findAccountForInvite(groupId, target.username!);
    expect(found?.profileId).toBe(target.profileId);
  });

  it('não diferencia maiúsculas, como o cadastro', async () => {
    const found = await invitesOf(organizer).findAccountForInvite(
      groupId,
      target.email.toUpperCase(),
    );
    expect(found?.profileId).toBe(target.profileId);
  });

  it('parte do e-mail não acha nada (nada de busca parcial)', async () => {
    const partial = target.email.slice(0, target.email.indexOf('@'));
    expect(await invitesOf(organizer).findAccountForInvite(groupId, partial)).toBeNull();
  });

  it('parte do nome de usuário não acha nada', async () => {
    const partial = target.username!.slice(0, -1);
    expect(await invitesOf(organizer).findAccountForInvite(groupId, partial)).toBeNull();
  });

  it('conta inexistente: null', async () => {
    const unknown = `ninguem-${crypto.randomUUID()}@example.com`;
    expect(await invitesOf(organizer).findAccountForInvite(groupId, unknown)).toBeNull();
  });

  it('jogador não busca: FORBIDDEN', async () => {
    await expect(
      invitesOf(player).findAccountForInvite(groupId, target.email),
    ).rejects.toMatchObject(refusal('FORBIDDEN'));
  });

  it('quem não é membro não busca: NOT_A_MEMBER', async () => {
    await expect(
      invitesOf(outsider).findAccountForInvite(groupId, target.email),
    ).rejects.toMatchObject(refusal('NOT_A_MEMBER'));
  });

  it('a resposta CRUA da RPC traz só id, nome e foto (sem e-mail ou nome de usuário)', async () => {
    const { data, error } = await organizer.client.rpc('find_account_for_invite', {
      p_group_id: groupId,
      p_identifier: target.email,
    });
    expect(error).toBeNull();
    // Igualdade exata: qualquer campo a mais (e-mail, nome de usuário) faz o teste falhar.
    expect(data).toEqual({ profile_id: target.profileId, name: target.name, avatar_path: null });
  });
});

// ---------------------------------------------------------------------------------------------
// Enviar (FR-017)
// ---------------------------------------------------------------------------------------------

describe('sendDirectInvite — o organizador convida com um papel', () => {
  it('cria um convite pendente com o papel escolhido e o nome do grupo', async () => {
    const group = await newGroup();

    const invite = await invitesOf(organizer).sendDirectInvite(
      group.id,
      target.profileId,
      'organizer',
    );

    expect(invite).toMatchObject({
      groupId: group.id,
      groupName: group.name,
      role: 'organizer',
      status: 'pending',
    });
  });

  it('registra quem convidou', async () => {
    const groupId = (await newGroup()).id;

    await invitesOf(organizer).sendDirectInvite(groupId, target.profileId, 'player');

    const [row] = await inviteRowsOf(groupId, target.profileId);
    expect(row?.invited_by).toBe(organizer.profileId);
  });

  it('quem foi removido pode ser convidado (é o caminho de volta dele, FR-018)', async () => {
    const groupId = (await newGroup()).id;
    await addMember(groupId, target, { status: 'inactive', reason: 'removed' });

    const invite = await invitesOf(organizer).sendDirectInvite(groupId, target.profileId, 'player');

    expect(invite.status).toBe('pending');
  });
});

describe('sendDirectInvite — reenviar com convite pendente atualiza o papel', () => {
  let groupId: string;
  let firstId: string;
  let secondId: string;

  beforeAll(async () => {
    groupId = (await newGroup()).id;
    firstId = await insertInvite(groupId, target, 'player');
    const second = await invitesOf(organizer).sendDirectInvite(
      groupId,
      target.profileId,
      'organizer',
    );
    secondId = second.id;
  });

  it('devolve o MESMO convite, e continua havendo um só', async () => {
    expect(secondId).toBe(firstId);
    expect(await inviteRowsOf(groupId, target.profileId)).toHaveLength(1);
  });

  it('o convite gravado passa a ter o papel do envio mais recente', async () => {
    const [row] = await inviteRowsOf(groupId, target.profileId);
    expect(row?.role).toBe('organizer');
  });
});

describe('sendDirectInvite — recusas', () => {
  it('quem já é membro ativo: ALREADY_MEMBER', async () => {
    const groupId = (await newGroup()).id;
    await addMember(groupId, target, { status: 'active', role: 'player' });

    await expect(
      invitesOf(organizer).sendDirectInvite(groupId, target.profileId, 'player'),
    ).rejects.toMatchObject(refusal('ALREADY_MEMBER'));
  });

  it('jogador não convida: FORBIDDEN', async () => {
    const groupId = (await newGroup()).id;
    await addMember(groupId, player, { status: 'active', role: 'player' });

    await expect(
      invitesOf(player).sendDirectInvite(groupId, target.profileId, 'player'),
    ).rejects.toMatchObject(refusal('FORBIDDEN'));
  });

  it('quem não é membro não convida: NOT_A_MEMBER', async () => {
    const groupId = (await newGroup()).id;

    await expect(
      invitesOf(outsider).sendDirectInvite(groupId, target.profileId, 'player'),
    ).rejects.toMatchObject(refusal('NOT_A_MEMBER'));
  });
});

// ---------------------------------------------------------------------------------------------
// Convites pendentes do convidado (FR-023: só o nome do grupo)
// ---------------------------------------------------------------------------------------------

describe('listMyPendingDirectInvites — o convidado vê os próprios convites pendentes', () => {
  let pendingGroup: { id: string; name: string };
  let declinedGroupId: string;
  let pendingId: string;

  beforeAll(async () => {
    pendingGroup = await newGroup();
    declinedGroupId = (await newGroup()).id;
    pendingId = await insertInvite(pendingGroup.id, invitee, 'organizer');
    await insertInvite(declinedGroupId, invitee, 'player', 'declined');
  });

  it('o convite pendente aparece com o nome do grupo e o papel', async () => {
    const mine = await invitesOf(invitee).listMyPendingDirectInvites();
    expect(mine.find((invite) => invite.id === pendingId)).toMatchObject({
      groupId: pendingGroup.id,
      groupName: pendingGroup.name,
      role: 'organizer',
      status: 'pending',
    });
  });

  it('convite já recusado não aparece', async () => {
    const mine = await invitesOf(invitee).listMyPendingDirectInvites();
    expect(mine.some((invite) => invite.groupId === declinedGroupId)).toBe(false);
  });

  it('convite de outra pessoa não aparece', async () => {
    const theirs = await invitesOf(outsider).listMyPendingDirectInvites();
    expect(theirs.some((invite) => invite.id === pendingId)).toBe(false);
  });

  it('com convite pendente, o convidado ainda NÃO lê o grupo direto na tabela (princípio V)', async () => {
    const { data, error } = await invitee.client
      .from('groups')
      .select('id')
      .eq('id', pendingGroup.id);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// Aceitar — resultado conferido pelo gabarito do domínio (FR-017, FR-018, FR-037)
// ---------------------------------------------------------------------------------------------

describe('respondDirectInvite(aceitar) — situação final conferida pelo gabarito', () => {
  it('quem nunca participou entra com o papel do convite', async () => {
    const groupId = (await newGroup()).id;
    const inviteId = await insertInvite(groupId, invitee, 'organizer');

    expect(await acceptOutcome(groupId, inviteId)).toEqual(
      domainOutcome(() => joinByDirectInvite(null, 'organizer')),
    );
  });

  it('quem saiu volta com o papel do convite', async () => {
    const groupId = (await newGroup()).id;
    await addMember(groupId, invitee, { status: 'inactive', reason: 'left' });
    const inviteId = await insertInvite(groupId, invitee, 'player');

    expect(await acceptOutcome(groupId, inviteId)).toEqual(
      domainOutcome(() => joinByDirectInvite({ status: 'inactive', reason: 'left' }, 'player')),
    );
  });

  it('quem foi removido volta: o convite direto desfaz o bloqueio (FR-018)', async () => {
    const groupId = (await newGroup()).id;
    await addMember(groupId, invitee, { status: 'inactive', reason: 'removed' });
    const inviteId = await insertInvite(groupId, invitee, 'player');

    expect(await acceptOutcome(groupId, inviteId)).toEqual(
      domainOutcome(() => joinByDirectInvite({ status: 'inactive', reason: 'removed' }, 'player')),
    );
  });

  it('quem já é membro ativo (entrou por link depois do convite) não aceita', async () => {
    const groupId = (await newGroup()).id;
    await addMember(groupId, invitee, { status: 'active', role: 'player' });
    const inviteId = await insertInvite(groupId, invitee, 'organizer');

    expect(await acceptOutcome(groupId, inviteId)).toEqual(
      domainOutcome(() => joinByDirectInvite({ status: 'active', role: 'player' }, 'organizer')),
    );
  });
});

describe('respondDirectInvite(aceitar) — o convite e a participação', () => {
  let groupId: string;
  let inviteId: string;

  beforeAll(async () => {
    groupId = (await newGroup()).id;
    inviteId = await insertInvite(groupId, invitee, 'player');
    await invitesOf(invitee).respondDirectInvite(inviteId, true);
  });

  it('o convite fica como aceito', async () => {
    expect(await inviteStatusOf(inviteId)).toBe('accepted');
  });

  it('quem entra ganha participação "não avaliado" na modalidade do grupo (FR-028)', async () => {
    const modality = await groupModalityOf(groupId);
    const profiles = await modalityProfilesOf(groupId, invitee.profileId);
    expect(profiles.map((profile) => [profile.group_modality_id, profile.is_unrated])).toEqual([
      [modality.id, true],
    ]);
  });
});

describe('respondDirectInvite(aceitar) — quem volta recupera as notas (FR-037)', () => {
  let groupId: string;
  let ratingValue: number;

  beforeAll(async () => {
    groupId = (await newGroup()).id;
    const admin = serviceClient();
    const membershipId = await addMember(groupId, invitee, {
      status: 'inactive',
      reason: 'removed',
    });
    const modality = await groupModalityOf(groupId);
    ratingValue = modality.scale_max; // diferente da nota padrão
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
        value: ratingValue,
      })),
    );
    if (ratings.error) throw new Error(`Falha ao criar notas: ${ratings.error.message}`);

    const inviteId = await insertInvite(groupId, invitee, 'player');
    await invitesOf(invitee).respondDirectInvite(inviteId, true);
  });

  it('as notas de antes continuam lá', async () => {
    const modality = await groupModalityOf(groupId);
    const [profile] = await modalityProfilesOf(groupId, invitee.profileId);
    expect(profile?.ratings.map((rating) => rating.value)).toEqual(
      modality.attributes.map(() => ratingValue),
    );
  });
});

// ---------------------------------------------------------------------------------------------
// Recusar e respostas inválidas
// ---------------------------------------------------------------------------------------------

describe('respondDirectInvite(recusar)', () => {
  let groupId: string;
  let inviteId: string;

  beforeAll(async () => {
    groupId = (await newGroup()).id;
    inviteId = await insertInvite(groupId, invitee, 'player');
    await invitesOf(invitee).respondDirectInvite(inviteId, false);
  });

  it('o convite fica como recusado', async () => {
    expect(await inviteStatusOf(inviteId)).toBe('declined');
  });

  it('quem recusou não entra no grupo', async () => {
    expect(await membershipRowsOf(groupId, invitee.profileId)).toEqual([]);
  });
});

describe('respondDirectInvite — recusas', () => {
  it('responder convite de OUTRA pessoa: INVITE_INVALID', async () => {
    const groupId = (await newGroup()).id;
    const inviteId = await insertInvite(groupId, invitee, 'player');

    await expect(invitesOf(outsider).respondDirectInvite(inviteId, true)).rejects.toMatchObject(
      refusal('INVITE_INVALID'),
    );
  });

  it('responder convite já recusado: INVITE_INVALID', async () => {
    const groupId = (await newGroup()).id;
    const inviteId = await insertInvite(groupId, invitee, 'player', 'declined');

    await expect(invitesOf(invitee).respondDirectInvite(inviteId, true)).rejects.toMatchObject(
      refusal('INVITE_INVALID'),
    );
  });

  it('convite inexistente: INVITE_INVALID', async () => {
    await expect(
      invitesOf(invitee).respondDirectInvite(crypto.randomUUID(), true),
    ).rejects.toMatchObject(refusal('INVITE_INVALID'));
  });
});
