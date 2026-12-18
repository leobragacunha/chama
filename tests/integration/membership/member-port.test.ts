// T067 — Testes de integração de listMembers e getMember (escritos ANTES do código: falham até a
// implementação da T067). Referências: FR-022, FR-023, FR-028, FR-037, princípio V;
// contracts/data-layer.md (MembershipPort).
//
// Como na T121: os testes passam pelo ADAPTADOR com clientes LOGADOS (RLS valendo); o cliente de
// serviço só PREPARA (jogador, ex-membros) e OBSERVA.
//
// Herdado da T066: o RLS deixa um membro ler também os vínculos INATIVOS. Quem garante que a lista
// mostra só os ativos (FR-022, FR-037) é o adaptador, e por isso o grupo tem um ex-membro que saiu
// e outro que foi removido.
//
// Contrato esperado da T067:
//   createSupabaseMemberships(() => client) → MembershipPort   (mesmo padrão dos outros adaptadores)
//   listMembers: só ativos, ordenados pelo nome; quem não é membro ativo → NOT_A_MEMBER.
//   getMember: membro ATIVO do grupo; vínculo inativo, de outro grupo ou inexistente → NOT_A_MEMBER
//     (a mesma resposta: não revela se o vínculo existe).
//
// Preparação: as contas são criadas UMA vez; o removido não faz login (só existe como dado), para
// poupar o limite de logins do Auth local. Os casos só LEEM.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GroupDetail } from '@/data/ports';
import { createSupabaseGroups } from '@/data/supabase/groups';
import { createSupabaseMemberships } from '@/data/supabase/memberships';
import { cleanupTestData, createTestUser, serviceClient, type TestUser } from '../helpers/supabase';

afterAll(cleanupTestData);

function membersOf(user: TestUser) {
  return createSupabaseMemberships(() => user.client);
}

const NOT_A_MEMBER = { name: 'DomainError', code: 'NOT_A_MEMBER' };

let organizer: TestUser;
let player: TestUser;
let outsider: TestUser;
let former: TestUser;
let removed: TestUser;
let group: GroupDetail;
let otherGroup: GroupDetail;

beforeAll(async () => {
  [organizer, player, outsider, former, removed] = await Promise.all([
    createTestUser({ name: 'Bruno Costa' }),
    createTestUser({ name: 'Ana Souza' }),
    createTestUser(),
    createTestUser({ name: 'Carla Dias' }),
    createTestUser({ name: 'Davi Reis', signIn: false }),
  ]);
  const admin = serviceClient();
  const { data: futsal, error } = await admin
    .from('modalities')
    .select('id')
    .eq('key', 'futsal')
    .single();
  if (error) throw new Error(`Futsal não está no catálogo: ${error.message}`);

  group = await createSupabaseGroups(() => organizer.client).createGroup({
    name: 'Futsal de quinta',
    modalityId: futsal.id,
  });
  // Outro grupo, do jogador: o organizador do primeiro não participa dele.
  otherGroup = await createSupabaseGroups(() => player.client).createGroup({
    name: 'Pelada de sábado',
    modalityId: futsal.id,
  });

  const leftAt = new Date().toISOString();
  const { error: insertError } = await admin.from('memberships').insert([
    { group_id: group.id, profile_id: player.profileId, role: 'player', status: 'active' },
    {
      group_id: group.id,
      profile_id: former.profileId,
      role: 'player',
      status: 'inactive',
      inactive_reason: 'left',
      left_at: leftAt,
    },
    {
      group_id: group.id,
      profile_id: removed.profileId,
      role: 'player',
      status: 'inactive',
      inactive_reason: 'removed',
      left_at: leftAt,
    },
  ]);
  if (insertError) throw new Error(`Falha ao adicionar membros: ${insertError.message}`);

  // O jogador já foi avaliado: participação sem a marca "não avaliado". (O organizador, criado pela
  // create_group, continua "não avaliado".) A posição vem da configuração do grupo, não do futsal.
  const groupModalityId = group.modalities[0]!.groupModalityId;
  const { data: attribute, error: attributeError } = await admin
    .from('group_modality_attributes')
    .select('position')
    .eq('group_modality_id', groupModalityId)
    .limit(1)
    .single();
  if (attributeError) throw new Error(`Falha ao ler atributo: ${attributeError.message}`);
  const { error: profileError } = await admin.from('member_modality_profiles').insert({
    membership_id: await membershipIdOf(group.id, player.profileId),
    group_modality_id: groupModalityId,
    position: attribute.position,
    is_unrated: false,
  });
  if (profileError) throw new Error(`Falha ao criar participação: ${profileError.message}`);
});

/** Id do vínculo da conta no grupo (lido pelo cliente de serviço). */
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

// ---------------------------------------------------------------------------------------------

describe('listMembers — a lista de membros do grupo (FR-022)', () => {
  it('mostra o organizador e o jogador, com o papel de cada um', async () => {
    const members = await membersOf(player).listMembers(group.id);

    expect(members.map(({ profileId, role }) => ({ profileId, role }))).toEqual(
      expect.arrayContaining([
        { profileId: organizer.profileId, role: 'organizer' },
        { profileId: player.profileId, role: 'player' },
      ]),
    );
  });

  it('não mostra quem saiu nem quem foi removido (FR-037)', async () => {
    const members = await membersOf(player).listMembers(group.id);

    const listed = members.map((member) => member.profileId);
    expect(listed).not.toContain(former.profileId);
    expect(listed).not.toContain(removed.profileId);
  });

  it('vem em ordem alfabética de nome', async () => {
    const members = await membersOf(player).listMembers(group.id);

    expect(members.map((member) => member.name)).toEqual(['Ana Souza', 'Bruno Costa']);
  });

  it('cada membro traz só nome, nome de usuário, foto, papel e a marca: nunca o e-mail', async () => {
    const [member] = await membersOf(player).listMembers(group.id);

    expect(Object.keys(member!).sort()).toEqual(
      ['avatarUrl', 'isUnrated', 'membershipId', 'name', 'profileId', 'role', 'username'].sort(),
    );
  });

  it('marca como "não avaliado" quem ainda não foi avaliado (FR-028)', async () => {
    const members = await membersOf(player).listMembers(group.id);

    const organizerRow = members.find((member) => member.profileId === organizer.profileId);
    expect(organizerRow?.isUnrated).toBe(true);
  });

  it('não marca quem já foi avaliado', async () => {
    const members = await membersOf(player).listMembers(group.id);

    const playerRow = members.find((member) => member.profileId === player.profileId);
    expect(playerRow?.isUnrated).toBe(false);
  });

  it('quem nunca participou do grupo recebe NOT_A_MEMBER (FR-023)', async () => {
    await expect(membersOf(outsider).listMembers(group.id)).rejects.toMatchObject(NOT_A_MEMBER);
  });

  it('quem saiu do grupo recebe NOT_A_MEMBER', async () => {
    await expect(membersOf(former).listMembers(group.id)).rejects.toMatchObject(NOT_A_MEMBER);
  });
});

describe('getMember — os dados de um membro (FR-022, FR-028, princípio V)', () => {
  it('devolve o nome e o papel do membro', async () => {
    const membershipId = await membershipIdOf(group.id, organizer.profileId);

    const member = await membersOf(player).getMember(group.id, membershipId);

    expect(member).toMatchObject({
      membershipId,
      profileId: organizer.profileId,
      name: 'Bruno Costa',
      role: 'organizer',
    });
  });

  it('traz a participação na modalidade do grupo, marcada como "não avaliado" (FR-028)', async () => {
    const membershipId = await membershipIdOf(group.id, organizer.profileId);

    const member = await membersOf(player).getMember(group.id, membershipId);

    expect(
      member.modalityProfiles.map(({ groupModalityId, isUnrated }) => ({
        groupModalityId,
        isUnrated,
      })),
    ).toEqual([{ groupModalityId: group.modalities[0]!.groupModalityId, isUnrated: true }]);
  });

  it('traz uma nota por atributo da modalidade, identificada pela chave do atributo', async () => {
    const membershipId = await membershipIdOf(group.id, organizer.profileId);
    const { data: attributes } = await serviceClient()
      .from('group_modality_attributes')
      .select('key')
      .eq('group_modality_id', group.modalities[0]!.groupModalityId);

    const member = await membersOf(player).getMember(group.id, membershipId);

    expect(member.modalityProfiles[0]?.ratings.map((rating) => rating.attributeKey).sort()).toEqual(
      attributes?.map((attribute) => attribute.key).sort(),
    );
  });

  it('um ex-membro não é encontrado: NOT_A_MEMBER (FR-037)', async () => {
    const membershipId = await membershipIdOf(group.id, former.profileId);

    await expect(membersOf(player).getMember(group.id, membershipId)).rejects.toMatchObject(
      NOT_A_MEMBER,
    );
  });

  it('um vínculo de OUTRO grupo não é encontrado neste: NOT_A_MEMBER', async () => {
    const membershipId = await membershipIdOf(otherGroup.id, player.profileId);

    await expect(membersOf(player).getMember(group.id, membershipId)).rejects.toMatchObject(
      NOT_A_MEMBER,
    );
  });

  it('quem nunca participou do grupo recebe NOT_A_MEMBER (FR-023)', async () => {
    const membershipId = await membershipIdOf(group.id, organizer.profileId);

    await expect(membersOf(outsider).getMember(group.id, membershipId)).rejects.toMatchObject(
      NOT_A_MEMBER,
    );
  });
});
