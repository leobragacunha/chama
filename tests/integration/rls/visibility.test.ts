// T066 — Testes de integração de visibilidade (SC-007, FR-012, FR-022, FR-023) e de escrita direta.
// Referências: data-model "Regras de acesso (RLS)", 0009_rls_policies.sql, princípio V.
//
// Aqui NÃO se passa pelo adaptador: os testes falam DIRETO com as tabelas, com clientes logados,
// como faria alguém tentando contornar o app pela API. É o RLS (e os grants por coluna) que precisa
// barrar, não as telas.
//
// Decisão (2026-12-18): o RLS deixa um membro ativo ler TODOS os vínculos do grupo, inclusive os
// inativos (o histórico de partidas vai precisar deles). "A lista mostra só os ativos" é regra da
// lista de membros (MembershipPort.listMembers, T067), testada lá. O caso "membro também lê os
// vínculos inativos" abaixo deixa essa decisão escrita: mudá-la faz o teste falhar.
//
// Preparação: o grupo é criado pelo organizador (create_group, coberta pela T050), o que já gera
// participação, notas e auditoria. O jogador e o ex-membro entram pelo cliente de serviço. Os casos
// só LEEM ou tentam escrever e são recusados; os de escrita conferem o estado pelo cliente de serviço.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSupabaseGroups } from '@/data/supabase/groups';
import { cleanupTestData, createTestUser, serviceClient, type TestUser } from '../helpers/supabase';

afterAll(cleanupTestData);

const PG_INSUFFICIENT_PRIVILEGE = '42501';

let organizer: TestUser;
let player: TestUser;
let outsider: TestUser;
let former: TestUser;
let groupId: string;
let groupModalityId: string;
let organizerModalityProfileId: string;

beforeAll(async () => {
  [organizer, player, outsider, former] = await Promise.all([
    createTestUser(),
    createTestUser(),
    createTestUser(),
    createTestUser(),
  ]);
  const admin = serviceClient();

  const { data: futsal, error: futsalError } = await admin
    .from('modalities')
    .select('id')
    .eq('key', 'futsal')
    .single();
  if (futsalError) throw new Error(`Futsal não está no catálogo: ${futsalError.message}`);
  const group = await createSupabaseGroups(() => organizer.client).createGroup({
    name: 'Futsal de quinta',
    modalityId: futsal.id,
  });
  groupId = group.id;
  groupModalityId = group.modalities[0]!.groupModalityId;

  const { data: profile, error: profileError } = await admin
    .from('member_modality_profiles')
    .select('id, membership:memberships!inner(profile_id)')
    .eq('membership.profile_id', organizer.profileId)
    .eq('group_modality_id', groupModalityId)
    .single();
  if (profileError) throw new Error(`Participação do organizador: ${profileError.message}`);
  organizerModalityProfileId = profile.id;

  // Num insert de várias linhas, a coluna que falta em uma delas vira nulo (não o valor padrão):
  // por isso as duas linhas têm as mesmas colunas.
  const memberships = await admin.from('memberships').insert([
    {
      group_id: groupId,
      profile_id: player.profileId,
      role: 'player',
      status: 'active',
      inactive_reason: null,
      left_at: null,
    },
    {
      group_id: groupId,
      profile_id: former.profileId,
      role: 'player',
      status: 'inactive',
      inactive_reason: 'left',
      left_at: new Date().toISOString(),
    },
  ]);
  if (memberships.error) {
    throw new Error(`Falha ao adicionar membros: ${memberships.error.message}`);
  }

  const link = await admin.from('invite_links').insert({
    group_id: groupId,
    token: 'Visibilidade0123456789AbCdEf',
    created_by: organizer.profileId,
  });
  if (link.error) throw new Error(`Falha ao criar link: ${link.error.message}`);
});

// ---------------------------------------------------------------------------------------------
// Quem não é membro não lê nada do grupo (SC-007, FR-023)
// ---------------------------------------------------------------------------------------------

describe('quem nunca participou não lê nenhuma linha do grupo', () => {
  it('groups', async () => {
    const { data } = await outsider.client.from('groups').select('id').eq('id', groupId);
    expect(data).toEqual([]);
  });

  it('memberships', async () => {
    const { data } = await outsider.client.from('memberships').select('id').eq('group_id', groupId);
    expect(data).toEqual([]);
  });

  it('group_modalities', async () => {
    const { data } = await outsider.client
      .from('group_modalities')
      .select('id')
      .eq('group_id', groupId);
    expect(data).toEqual([]);
  });

  it('group_modality_attributes', async () => {
    const { data } = await outsider.client
      .from('group_modality_attributes')
      .select('id')
      .eq('group_modality_id', groupModalityId);
    expect(data).toEqual([]);
  });

  it('member_modality_profiles', async () => {
    const { data } = await outsider.client
      .from('member_modality_profiles')
      .select('id')
      .eq('group_modality_id', groupModalityId);
    expect(data).toEqual([]);
  });

  it('ratings', async () => {
    const { data } = await outsider.client
      .from('ratings')
      .select('id')
      .eq('member_modality_profile_id', organizerModalityProfileId);
    expect(data).toEqual([]);
  });

  it('rating_changes', async () => {
    const { data } = await outsider.client
      .from('rating_changes')
      .select('id')
      .eq('member_modality_profile_id', organizerModalityProfileId);
    expect(data).toEqual([]);
  });

  it('invite_links', async () => {
    const { data } = await outsider.client
      .from('invite_links')
      .select('id')
      .eq('group_id', groupId);
    expect(data).toEqual([]);
  });
});

describe('quem saiu do grupo deixa de ler o grupo', () => {
  it('groups', async () => {
    const { data } = await former.client.from('groups').select('id').eq('id', groupId);
    expect(data).toEqual([]);
  });

  it('memberships', async () => {
    const { data } = await former.client.from('memberships').select('id').eq('group_id', groupId);
    expect(data).toEqual([]);
  });

  it('ratings', async () => {
    const { data } = await former.client
      .from('ratings')
      .select('id')
      .eq('member_modality_profile_id', organizerModalityProfileId);
    expect(data).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// O que um membro lê (FR-022, princípio V)
// ---------------------------------------------------------------------------------------------

describe('o que um membro (jogador) lê do grupo', () => {
  it('lê os membros ativos e o papel de cada um', async () => {
    const { data } = await player.client
      .from('memberships')
      .select('profile_id, role')
      .eq('group_id', groupId)
      .eq('status', 'active');

    expect(data).toEqual(
      expect.arrayContaining([
        { profile_id: organizer.profileId, role: 'organizer' },
        { profile_id: player.profileId, role: 'player' },
      ]),
    );
    expect(data).toHaveLength(2);
  });

  it('também lê os vínculos inativos: o filtro "só ativos" é da lista de membros (T067)', async () => {
    const { data } = await player.client
      .from('memberships')
      .select('profile_id')
      .eq('group_id', groupId)
      .eq('status', 'inactive');

    expect(data).toEqual([{ profile_id: former.profileId }]);
  });

  it('lê o nome de outro membro', async () => {
    const { data } = await player.client
      .from('profiles')
      .select('name')
      .eq('id', organizer.profileId);

    expect(data).toEqual([{ name: organizer.name }]);
  });

  it('não consegue ler o e-mail de outro membro: a coluna é negada pelo banco', async () => {
    const { error } = await player.client
      .from('profiles')
      .select('email')
      .eq('id', organizer.profileId);

    expect(error?.code).toBe(PG_INSUFFICIENT_PRIVILEGE);
  });

  it('lê as notas dos membros (notas são visíveis a todos os membros — princípio V)', async () => {
    const { data } = await player.client
      .from('ratings')
      .select('id')
      .eq('member_modality_profile_id', organizerModalityProfileId);

    expect(data?.length).toBeGreaterThan(0);
  });

  it('não lê os links de convite: só organizadores', async () => {
    const { data } = await player.client.from('invite_links').select('id').eq('group_id', groupId);
    expect(data).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// Entrar ou subir de papel só por convite e RPC (FR-012)
// ---------------------------------------------------------------------------------------------

describe('escrita direta em memberships é barrada', () => {
  it('quem não é membro não consegue se inserir no grupo: permissão negada', async () => {
    const { error } = await outsider.client
      .from('memberships')
      .insert({ group_id: groupId, profile_id: outsider.profileId, role: 'player' });

    expect(error?.code).toBe(PG_INSUFFICIENT_PRIVILEGE);
  });

  it('a tentativa de se inserir não deixa vínculo criado', async () => {
    await outsider.client
      .from('memberships')
      .insert({ group_id: groupId, profile_id: outsider.profileId, role: 'player' });

    const { data } = await serviceClient()
      .from('memberships')
      .select('id')
      .eq('group_id', groupId)
      .eq('profile_id', outsider.profileId);
    expect(data).toEqual([]);
  });

  it('jogador não consegue se promover a organizador: permissão negada', async () => {
    const { error } = await player.client
      .from('memberships')
      .update({ role: 'organizer' })
      .eq('group_id', groupId)
      .eq('profile_id', player.profileId);

    expect(error?.code).toBe(PG_INSUFFICIENT_PRIVILEGE);
  });

  it('a tentativa de se promover não muda o papel', async () => {
    await player.client
      .from('memberships')
      .update({ role: 'organizer' })
      .eq('group_id', groupId)
      .eq('profile_id', player.profileId);

    const { data } = await serviceClient()
      .from('memberships')
      .select('role')
      .eq('group_id', groupId)
      .eq('profile_id', player.profileId)
      .single();
    expect(data?.role).toBe('player');
  });
});
