// T072 — Testes de integração de papéis e remoção (escritos ANTES do código: falham até a T076 e a
// T078). Referências: FR-010, FR-019, FR-021, spec US5 (cenários 3, 4 e 9), princípio V,
// contracts/data-layer.md (MembershipPort.setRole, removeMember).
//
// O que está sendo testado: o ADAPTADOR MembershipPort (src/data/supabase/memberships.ts, T078)
// falando com o Supabase LOCAL de verdade, inclusive as RPCs `set_member_role` e `remove_member`
// (T076). Como na T058, os testes passam pelo adaptador com clientes LOGADOS (RLS valendo); o
// cliente de serviço só PREPARA (vínculos, notas) e OBSERVA o que ficou gravado.
//
// Contrato esperado da T076/T078 (mesmos códigos de create_invite_link):
//   setRole(groupId, membershipId, role) / removeMember(groupId, membershipId)
//   jogador → FORBIDDEN; quem não é membro → NOT_A_MEMBER; vínculo inativo, de outro grupo ou
//   inexistente → NOT_A_MEMBER; último organizador rebaixado → LAST_ORGANIZER (gatilho da 0010).
//   Remover A SI MESMO → FORBIDDEN, mesmo havendo outro organizador (decidido em 2026-12-21): para
//   deixar o grupo existe "Sair" (US6, T083), que não deixa a pessoa marcada como removida.
//   Por isso o "último organizador não é removido" não tem caminho pela remove_member: só ele
//   mesmo poderia se remover. Quem segura esse caso é a recusa acima e, por baixo, o gatilho.
//
// GABARITO (decidido em 2026-12-17): o resultado esperado da remoção (situação final ou código de
// recusa) vem de `removeFromGroup` do domínio (src/domain/membership/transitions.ts), como na
// T058. O que depende de quem age ou dos outros membros (FORBIDDEN, LAST_ORGANIZER, vínculo de
// outro grupo) não está no domínio e continua escrito à mão.
//
// Preparação: só as 3 contas que AGEM fazem login (limite de logins do Auth local); os alvos
// existem só como dados (`signIn: false`). Cada caso que altera algo usa um grupo PRÓPRIO, criado
// no seu beforeAll. Quando um bloco confere várias coisas da mesma alteração, a alteração acontece
// UMA vez no beforeAll e os casos só leem o resultado.
//
// Nada de futsal fixo: notas e posição vêm da configuração do próprio grupo.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSupabaseGroups } from '@/data/supabase/groups';
import { createSupabaseMemberships } from '@/data/supabase/memberships';
import { isDomainError } from '@/domain/errors';
import { removeFromGroup, type MembershipState } from '@/domain/membership/transitions';
import { cleanupTestData, createTestUser, serviceClient, type TestUser } from '../helpers/supabase';

afterAll(cleanupTestData);

let organizer: TestUser;
let player: TestUser;
let outsider: TestUser;
let targetPlayer: TestUser;
let targetOrganizer: TestUser;
let futsalId: string;

beforeAll(async () => {
  [organizer, player, outsider, targetPlayer, targetOrganizer] = await Promise.all([
    createTestUser(),
    createTestUser(),
    createTestUser(),
    createTestUser({ signIn: false }),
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

function membersOf(user: TestUser) {
  return createSupabaseMemberships(() => user.client);
}

function refusal(code: string) {
  return { name: 'DomainError', code };
}

/** Grupo novo; quem cria é o único organizador (create_group, já coberto pela T050). */
async function newGroup(owner: TestUser = organizer) {
  const group = await createSupabaseGroups(() => owner.client).createGroup({
    name: `Grupo ${crypto.randomUUID().slice(0, 8)}`,
    modalityId: futsalId,
  });
  return group.id;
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

async function membershipIdOf(groupId: string, profileId: string): Promise<string> {
  const { data, error } = await serviceClient()
    .from('memberships')
    .select('id')
    .eq('group_id', groupId)
    .eq('profile_id', profileId)
    .single();
  if (error) throw new Error(`Vínculo não encontrado: ${error.message}`);
  return data.id;
}

/** A situação do vínculo, no formato do domínio. */
async function membershipStateOf(membershipId: string): Promise<MembershipState> {
  const { data, error } = await serviceClient()
    .from('memberships')
    .select('role, status, inactive_reason')
    .eq('id', membershipId)
    .single();
  if (error) throw new Error(`Falha ao ler vínculo: ${error.message}`);
  return data.status === 'active'
    ? { status: 'active', role: data.role }
    : {
        status: 'inactive',
        reason: data.inactive_reason as 'left' | 'removed' | 'account_deleted',
      };
}

async function roleOf(membershipId: string) {
  const state = await membershipStateOf(membershipId);
  return state.status === 'active' ? state.role : null;
}

/** Código da recusa do adaptador; `null` se a operação foi aceita. Erro fora do domínio sobe. */
async function refusalOf(operation: () => Promise<unknown>): Promise<string | null> {
  try {
    await operation();
    return null;
  } catch (error) {
    if (isDomainError(error)) return error.code;
    throw error;
  }
}

type Outcome = { state: MembershipState } | { refused: string };

/** O que o DOMÍNIO diz que a remoção deve fazer (o gabarito). */
function domainRemovalOutcome(current: MembershipState): Outcome {
  try {
    return { state: removeFromGroup(current) };
  } catch (error) {
    if (isDomainError(error)) return { refused: error.code };
    throw error;
  }
}

/** O que o BANCO fez quando o organizador removeu o vínculo: a situação final ou a recusa. */
async function removalOutcome(groupId: string, membershipId: string): Promise<Outcome> {
  const refused = await refusalOf(() => membersOf(organizer).removeMember(groupId, membershipId));
  if (refused) return { refused };
  return { state: await membershipStateOf(membershipId) };
}

/**
 * Participação JÁ AVALIADA, com notas no máximo da escala. Inserir as notas aciona o gatilho de
 * auditoria (0011), então o membro também fica com histórico em `rating_changes`.
 */
async function addRatings(membershipId: string, groupId: string) {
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
  const { data: profile, error: profileError } = await admin
    .from('member_modality_profiles')
    .insert({
      membership_id: membershipId,
      group_modality_id: modality.id,
      position: attributes[0]!.position,
      is_unrated: false,
    })
    .select('id')
    .single();
  if (profileError) throw new Error(`Falha ao criar participação: ${profileError.message}`);
  const ratings = await admin.from('ratings').insert(
    attributes.map((attribute) => ({
      member_modality_profile_id: profile.id,
      attribute_id: attribute.id,
      value: modality.scale_max,
    })),
  );
  if (ratings.error) throw new Error(`Falha ao criar notas: ${ratings.error.message}`);
  return profile.id;
}

/** Fotografia do que precisa sobreviver à remoção: participação, notas e histórico de notas. */
async function participationSnapshot(membershipId: string) {
  const admin = serviceClient();
  const { data: profiles, error } = await admin
    .from('member_modality_profiles')
    .select('id, position, is_unrated, ratings(attribute_id, value)')
    .eq('membership_id', membershipId)
    .order('id');
  if (error) throw new Error(`Falha ao ler participações: ${error.message}`);
  for (const profile of profiles) {
    profile.ratings.sort((a, b) => a.attribute_id.localeCompare(b.attribute_id));
  }
  return profiles;
}

async function ratingHistoryOf(memberModalityProfileId: string) {
  const { data, error } = await serviceClient()
    .from('rating_changes')
    .select('id, attribute_key, old_value, new_value, changed_by, reason')
    .eq('member_modality_profile_id', memberModalityProfileId)
    .order('id');
  if (error) throw new Error(`Falha ao ler rating_changes: ${error.message}`);
  return data;
}

async function accountDataOf(profileId: string) {
  const { data, error } = await serviceClient()
    .from('profiles')
    .select('name, username, avatar_path, deleted_at')
    .eq('id', profileId)
    .single();
  if (error) throw new Error(`Falha ao ler perfil: ${error.message}`);
  return data;
}

// ---------------------------------------------------------------------------------------------
// setRole — promover e rebaixar (FR-019, FR-010)
// ---------------------------------------------------------------------------------------------

describe('setRole — o organizador muda papéis', () => {
  it('promove um jogador a organizador (cenário 3)', async () => {
    const groupId = await newGroup();
    const membershipId = await addMember(groupId, targetPlayer, {
      status: 'active',
      role: 'player',
    });

    await membersOf(organizer).setRole(groupId, membershipId, 'organizer');

    expect(await roleOf(membershipId)).toBe('organizer');
  });

  it('rebaixa outro organizador a jogador (cenário 3)', async () => {
    const groupId = await newGroup();
    const membershipId = await addMember(groupId, targetOrganizer, {
      status: 'active',
      role: 'organizer',
    });

    await membersOf(organizer).setRole(groupId, membershipId, 'player');

    expect(await roleOf(membershipId)).toBe('player');
  });

  it('rebaixa a si mesmo quando há outro organizador', async () => {
    const groupId = await newGroup();
    await addMember(groupId, targetOrganizer, { status: 'active', role: 'organizer' });
    const ownMembershipId = await membershipIdOf(groupId, organizer.profileId);

    await membersOf(organizer).setRole(groupId, ownMembershipId, 'player');

    expect(await roleOf(ownMembershipId)).toBe('player');
  });
});

describe('setRole — recusas', () => {
  it('o único organizador não se rebaixa: LAST_ORGANIZER (cenário 4, FR-010)', async () => {
    const groupId = await newGroup();
    const ownMembershipId = await membershipIdOf(groupId, organizer.profileId);

    await expect(
      membersOf(organizer).setRole(groupId, ownMembershipId, 'player'),
    ).rejects.toMatchObject(refusal('LAST_ORGANIZER'));
  });

  it('jogador não promove ninguém: FORBIDDEN', async () => {
    const groupId = await newGroup();
    await addMember(groupId, player, { status: 'active', role: 'player' });
    const targetId = await addMember(groupId, targetPlayer, { status: 'active', role: 'player' });

    await expect(membersOf(player).setRole(groupId, targetId, 'organizer')).rejects.toMatchObject(
      refusal('FORBIDDEN'),
    );
  });

  it('quem não é membro do grupo: NOT_A_MEMBER', async () => {
    const groupId = await newGroup();
    const targetId = await addMember(groupId, targetPlayer, { status: 'active', role: 'player' });

    await expect(membersOf(outsider).setRole(groupId, targetId, 'organizer')).rejects.toMatchObject(
      refusal('NOT_A_MEMBER'),
    );
  });

  it('vínculo inativo (saiu do grupo) não recebe papel: NOT_A_MEMBER', async () => {
    const groupId = await newGroup();
    const targetId = await addMember(groupId, targetPlayer, { status: 'inactive', reason: 'left' });

    await expect(
      membersOf(organizer).setRole(groupId, targetId, 'organizer'),
    ).rejects.toMatchObject(refusal('NOT_A_MEMBER'));
  });

  it('vínculo de OUTRO grupo, mesmo do mesmo organizador: NOT_A_MEMBER', async () => {
    const groupId = await newGroup();
    const otherGroupId = await newGroup();
    const otherGroupTargetId = await addMember(otherGroupId, targetPlayer, {
      status: 'active',
      role: 'player',
    });

    await expect(
      membersOf(organizer).setRole(groupId, otherGroupTargetId, 'organizer'),
    ).rejects.toMatchObject(refusal('NOT_A_MEMBER'));
  });
});

// ---------------------------------------------------------------------------------------------
// removeMember — remover (FR-021, FR-010, FR-018)
// ---------------------------------------------------------------------------------------------

describe('removeMember — resultado conferido pelo gabarito do domínio', () => {
  it('jogador ativo é removido', async () => {
    const groupId = await newGroup();
    const membershipId = await addMember(groupId, targetPlayer, {
      status: 'active',
      role: 'player',
    });

    expect(await removalOutcome(groupId, membershipId)).toEqual(
      domainRemovalOutcome({ status: 'active', role: 'player' }),
    );
  });

  it('outro organizador é removido diretamente, sem rebaixar antes (cenário 9)', async () => {
    const groupId = await newGroup();
    const membershipId = await addMember(groupId, targetOrganizer, {
      status: 'active',
      role: 'organizer',
    });

    expect(await removalOutcome(groupId, membershipId)).toEqual(
      domainRemovalOutcome({ status: 'active', role: 'organizer' }),
    );
  });

  it('quem já saiu do grupo não é "removido" por cima', async () => {
    const groupId = await newGroup();
    const membershipId = await addMember(groupId, targetPlayer, {
      status: 'inactive',
      reason: 'left',
    });

    expect(await removalOutcome(groupId, membershipId)).toEqual(
      domainRemovalOutcome({ status: 'inactive', reason: 'left' }),
    );
  });
});

describe('removeMember — recusas', () => {
  it('organizador não remove a si mesmo, mesmo havendo outro organizador: FORBIDDEN', async () => {
    const groupId = await newGroup();
    await addMember(groupId, targetOrganizer, { status: 'active', role: 'organizer' });
    const ownMembershipId = await membershipIdOf(groupId, organizer.profileId);

    await expect(membersOf(organizer).removeMember(groupId, ownMembershipId)).rejects.toMatchObject(
      refusal('FORBIDDEN'),
    );
  });

  it('jogador não remove ninguém: FORBIDDEN', async () => {
    const groupId = await newGroup();
    await addMember(groupId, player, { status: 'active', role: 'player' });
    const targetId = await addMember(groupId, targetPlayer, { status: 'active', role: 'player' });

    await expect(membersOf(player).removeMember(groupId, targetId)).rejects.toMatchObject(
      refusal('FORBIDDEN'),
    );
  });

  it('quem não é membro do grupo: NOT_A_MEMBER', async () => {
    const groupId = await newGroup();
    const targetId = await addMember(groupId, targetPlayer, { status: 'active', role: 'player' });

    await expect(membersOf(outsider).removeMember(groupId, targetId)).rejects.toMatchObject(
      refusal('NOT_A_MEMBER'),
    );
  });

  it('vínculo de OUTRO grupo, mesmo do mesmo organizador: NOT_A_MEMBER', async () => {
    const groupId = await newGroup();
    const otherGroupId = await newGroup();
    const otherGroupTargetId = await addMember(otherGroupId, targetPlayer, {
      status: 'active',
      role: 'player',
    });

    await expect(
      membersOf(organizer).removeMember(groupId, otherGroupTargetId),
    ).rejects.toMatchObject(refusal('NOT_A_MEMBER'));
  });
});

describe('removeMember — a remoção preserva perfil e histórico (FR-021, princípio V)', () => {
  let membershipId: string;
  let modalityProfileId: string;
  let accountBefore: Awaited<ReturnType<typeof accountDataOf>>;
  let participationBefore: Awaited<ReturnType<typeof participationSnapshot>>;
  let historyBefore: Awaited<ReturnType<typeof ratingHistoryOf>>;

  beforeAll(async () => {
    const groupId = await newGroup();
    membershipId = await addMember(groupId, targetPlayer, { status: 'active', role: 'player' });
    modalityProfileId = await addRatings(membershipId, groupId);
    accountBefore = await accountDataOf(targetPlayer.profileId);
    participationBefore = await participationSnapshot(membershipId);
    historyBefore = await ratingHistoryOf(modalityProfileId);
    if (historyBefore.length === 0) {
      throw new Error('Preparação: as notas deveriam ter gerado histórico (gatilho da 0011)');
    }

    await membersOf(organizer).removeMember(groupId, membershipId);
  });

  it('os dados de conta da pessoa removida não mudam', async () => {
    expect(await accountDataOf(targetPlayer.profileId)).toEqual(accountBefore);
  });

  it('a participação na modalidade e as notas continuam guardadas', async () => {
    expect(await participationSnapshot(membershipId)).toEqual(participationBefore);
  });

  it('o histórico de notas continua igual', async () => {
    expect(await ratingHistoryOf(modalityProfileId)).toEqual(historyBefore);
  });
});
