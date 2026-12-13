// T121 — Testes de integração de listMyGroups, getGroup e updateGroup (escritos ANTES do código:
// falham até a implementação da T121). Referências: FR-022, FR-023, FR-024, FR-007;
// contracts/data-layer.md (GroupPort); 0009_rls_policies.sql (groups_select_members,
// groups_update_organizers).
//
// Como na T050: os testes passam pelo ADAPTADOR com clientes LOGADOS (RLS valendo); o cliente de
// serviço só PREPARA (vínculos de jogador e de ex-membro) e OBSERVA o que ficou gravado.
//
// Preparação: as 4 contas são criadas UMA vez (o Auth local limita logins por minuto) e nunca
// mudam. Cada bloco cria os PRÓPRIOS grupos; nos testes de edição, cada caso cria o seu grupo, para
// nenhum caso enxergar a edição de outro.
//
// "Não membro" e "ex-membro" recebem NOT_A_MEMBER (não revela nada do grupo — FR-023); membro que
// não é organizador tentando editar recebe FORBIDDEN.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSupabaseGroups } from '@/data/supabase/groups';
import type { Role } from '@/data/ports';
import { cleanupTestData, createTestUser, serviceClient, type TestUser } from '../helpers/supabase';

afterAll(cleanupTestData);

function groupsOf(user: TestUser) {
  return createSupabaseGroups(() => user.client);
}

let organizer: TestUser;
let player: TestUser;
let outsider: TestUser;
let former: TestUser;
let futsal: { id: string; key: string; name: string };

beforeAll(async () => {
  [organizer, player, outsider, former] = await Promise.all([
    createTestUser(),
    createTestUser(),
    createTestUser(),
    createTestUser(),
  ]);
  const { data, error } = await serviceClient()
    .from('modalities')
    .select('id, key, name')
    .eq('key', 'futsal')
    .single();
  if (error) throw new Error(`Futsal não está no catálogo: ${error.message}`);
  futsal = data;
});

/** Grupo novo, criado pelo organizador pelo próprio adaptador (T053, já coberto pela T050). */
async function newGroup(name = 'Futsal de quinta', description = 'Quadra do clube') {
  return groupsOf(organizer).createGroup({ name, description, modalityId: futsal.id });
}

/** Põe a conta no grupo como membro ATIVO (preparação, pelo cliente de serviço). */
async function addActiveMember(groupId: string, user: TestUser, role: Role) {
  const { error } = await serviceClient()
    .from('memberships')
    .insert({ group_id: groupId, profile_id: user.profileId, role, status: 'active' });
  if (error) throw new Error(`Falha ao adicionar membro: ${error.message}`);
}

/** Põe a conta no grupo como ex-membro: saiu por conta própria (FR-037). */
async function addFormerMember(groupId: string, user: TestUser) {
  const { error } = await serviceClient().from('memberships').insert({
    group_id: groupId,
    profile_id: user.profileId,
    role: 'player',
    status: 'inactive',
    inactive_reason: 'left',
    left_at: new Date().toISOString(),
  });
  if (error) throw new Error(`Falha ao adicionar ex-membro: ${error.message}`);
}

/** O que está gravado no banco (lido sem RLS). */
async function storedGroup(groupId: string) {
  const { data, error } = await serviceClient()
    .from('groups')
    .select('name, description')
    .eq('id', groupId)
    .single();
  if (error) throw new Error(`Falha ao ler o grupo: ${error.message}`);
  return data;
}

const NOT_A_MEMBER = { name: 'DomainError', code: 'NOT_A_MEMBER' };
const FORBIDDEN = { name: 'DomainError', code: 'FORBIDDEN' };

// ---------------------------------------------------------------------------------------------

describe('listMyGroups — os grupos de que participo, com o meu papel (FR-024)', () => {
  let shared: { id: string; name: string };
  let othersGroup: { id: string };

  beforeAll(async () => {
    shared = await newGroup('Grupo compartilhado');
    await addActiveMember(shared.id, player, 'player');
    await addFormerMember(shared.id, former);
    othersGroup = await groupsOf(outsider).createGroup({
      name: 'Grupo de outra pessoa',
      modalityId: futsal.id,
    });
  });

  it('lista o grupo para quem o criou, com o papel de organizador', async () => {
    const listed = await groupsOf(organizer).listMyGroups();
    expect(listed).toContainEqual({ id: shared.id, name: shared.name, myRole: 'organizer' });
  });

  it('lista o grupo para um jogador, com o papel de jogador', async () => {
    const listed = await groupsOf(player).listMyGroups();
    expect(listed).toContainEqual({ id: shared.id, name: shared.name, myRole: 'player' });
  });

  it('não lista grupo de que a pessoa não participa', async () => {
    const listed = await groupsOf(organizer).listMyGroups();
    expect(listed.map((group) => group.id)).not.toContain(othersGroup.id);
  });

  it('não lista grupo de que a pessoa saiu', async () => {
    const listed = await groupsOf(former).listMyGroups();
    expect(listed.map((group) => group.id)).not.toContain(shared.id);
  });
});

describe('getGroup — só membros ativos veem o grupo (FR-023)', () => {
  let group: { id: string };

  beforeAll(async () => {
    group = await newGroup('Grupo para ler', 'Descrição do grupo');
    await addActiveMember(group.id, player, 'player');
    await addFormerMember(group.id, former);
  });

  it('devolve o grupo a um membro ativo, com o papel dele e a modalidade do grupo', async () => {
    const detail = await groupsOf(player).getGroup(group.id);
    expect(detail).toEqual({
      id: group.id,
      name: 'Grupo para ler',
      description: 'Descrição do grupo',
      myRole: 'player',
      modalities: [{ groupModalityId: expect.any(String) as string, modality: futsal }],
      createdAt: expect.any(String) as string,
    });
  });

  it('recusa quem não participa do grupo, com NOT_A_MEMBER', async () => {
    await expect(groupsOf(outsider).getGroup(group.id)).rejects.toMatchObject(NOT_A_MEMBER);
  });

  it('recusa quem saiu do grupo, com NOT_A_MEMBER', async () => {
    await expect(groupsOf(former).getGroup(group.id)).rejects.toMatchObject(NOT_A_MEMBER);
  });

  it('recusa grupo inexistente com o mesmo NOT_A_MEMBER (não revela se o grupo existe)', async () => {
    await expect(groupsOf(organizer).getGroup(crypto.randomUUID())).rejects.toMatchObject(
      NOT_A_MEMBER,
    );
  });
});

describe('updateGroup — organizador edita nome e descrição', () => {
  it('grava o novo nome', async () => {
    const group = await newGroup();

    await groupsOf(organizer).updateGroup(group.id, { name: 'Futsal de sexta' });

    expect((await storedGroup(group.id)).name).toBe('Futsal de sexta');
  });

  it('devolve o grupo já com o novo nome', async () => {
    const group = await newGroup();

    const updated = await groupsOf(organizer).updateGroup(group.id, { name: 'Futsal de sexta' });

    expect(updated).toMatchObject({ id: group.id, name: 'Futsal de sexta', myRole: 'organizer' });
  });

  it('campo ausente no pedido não muda: editar só a descrição mantém o nome', async () => {
    const group = await newGroup('Nome mantido');

    await groupsOf(organizer).updateGroup(group.id, { description: 'Outra quadra' });

    expect(await storedGroup(group.id)).toEqual({
      name: 'Nome mantido',
      description: 'Outra quadra',
    });
  });

  it('descrição null remove a descrição', async () => {
    const group = await newGroup();

    await groupsOf(organizer).updateGroup(group.id, { description: null });

    expect((await storedGroup(group.id)).description).toBeNull();
  });

  it('grava o nome sem os espaços das pontas', async () => {
    const group = await newGroup();

    await groupsOf(organizer).updateGroup(group.id, { name: '  Futsal de sexta  ' });

    expect((await storedGroup(group.id)).name).toBe('Futsal de sexta');
  });

  it('descrição só com espaços remove a descrição', async () => {
    const group = await newGroup();

    await groupsOf(organizer).updateGroup(group.id, { description: '   ' });

    expect((await storedGroup(group.id)).description).toBeNull();
  });

  it('pedido sem nenhum campo não muda nada', async () => {
    const group = await newGroup('Sem mudança', 'Descrição original');

    await groupsOf(organizer).updateGroup(group.id, {});

    expect(await storedGroup(group.id)).toEqual({
      name: 'Sem mudança',
      description: 'Descrição original',
    });
  });
});

describe('updateGroup — recusas', () => {
  it('recusa jogador (membro que não é organizador), com FORBIDDEN', async () => {
    const group = await newGroup();
    await addActiveMember(group.id, player, 'player');

    const update = groupsOf(player).updateGroup(group.id, { name: 'Tomado' });

    await expect(update).rejects.toMatchObject(FORBIDDEN);
  });

  it('a recusa do jogador não altera o grupo', async () => {
    const group = await newGroup('Nome original');
    await addActiveMember(group.id, player, 'player');

    await groupsOf(player)
      .updateGroup(group.id, { name: 'Tomado' })
      .catch(() => undefined); // a recusa em si é conferida no caso anterior

    expect((await storedGroup(group.id)).name).toBe('Nome original');
  });

  it('recusa quem não participa do grupo, com NOT_A_MEMBER', async () => {
    const group = await newGroup();

    const update = groupsOf(outsider).updateGroup(group.id, { name: 'Tomado' });

    await expect(update).rejects.toMatchObject(NOT_A_MEMBER);
  });

  it('recusa nome vazio, com VALIDATION_FAILED no campo do nome', async () => {
    const group = await newGroup();

    const update = groupsOf(organizer).updateGroup(group.id, { name: '   ' });

    await expect(update).rejects.toMatchObject({
      name: 'DomainError',
      code: 'VALIDATION_FAILED',
      details: { issues: [{ field: 'name', reason: 'required' }] },
    });
  });
});
