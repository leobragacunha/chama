// T050 — Testes de integração da criação de grupo (escritos ANTES do código: falham até a T052/T053).
// Referências: FR-007, FR-008, FR-009, FR-025, FR-028, data-model (groups, group_modalities,
// group_modality_attributes, memberships, member_modality_profiles, ratings),
// contracts/data-layer.md (GroupPort), contracts/routes-and-functions.md (RPC create_group).
//
// O que está sendo testado: o ADAPTADOR GroupPort (src/data/supabase/groups.ts, T053) falando com o
// Supabase LOCAL de verdade, inclusive a RPC transacional `create_group` (T052). Como na T040, os
// testes passam pelo adaptador (é ele que transforma as recusas do banco em códigos do domínio) e
// usam um cliente LOGADO, com o RLS valendo como para um usuário real.
//
// Contrato esperado da T053:
//   createSupabaseGroups(() => client) → GroupPort   (mesmo padrão de createSupabaseAuth, T044)
//
// Contrato esperado da T052 (decisão da T050): modalidade indisponível OU inexistente é recusada com
//   VALIDATION_FAILED, issues [{ field: 'modalityId', reason: 'unavailable' }]
// (no formato da convenção 1 de src/data/supabase/errors.ts: 'chama:VALIDATION_FAILED' + DETAIL).
// Assim o formulário mostra o erro no campo da modalidade, e quem chama a RPC não descobre se uma
// modalidade escondida existe.
//
// Onde se confere o resultado: com o cliente de SERVIÇO, que lê tudo sem RLS. Ele só OBSERVA o que
// a criação gravou; quem cria é sempre o cliente logado.
//
// Nada de futsal fixo nos testes: o esperado é lido do próprio catálogo (modalities.default_config).
// Que esse padrão é o de supabase/catalog/futsal.json (escala 0–100, 60%, 6 atributos), quem garante
// é tests/integration/catalog/base.test.ts (T035).
//
// Preparação: cada bloco cria as próprias contas e o próprio grupo no beforeAll; os casos só LEEM.
// Nenhum caso depende de outro ter rodado.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSupabaseGroups } from '@/data/supabase/groups';
import type { GroupDetail } from '@/data/ports';
import { validateModalityConfig, type ModalityConfig } from '@/domain/modality/config-schema';
import { defaultRating } from '@/domain/modality/scale';
import {
  cleanupTestData,
  createTestModality,
  createTestUser,
  serviceClient,
  type TestModality,
  type TestUser,
} from '../helpers/supabase';

afterAll(cleanupTestData);

/** Um adaptador que fala com o banco como a conta informada. */
function groupsOf(user: TestUser) {
  return createSupabaseGroups(() => user.client);
}

interface CatalogModality {
  id: string;
  key: string;
  name: string;
  config: ModalityConfig;
}

/** O futsal do catálogo, com a configuração padrão já conferida pelo esquema do domínio (T033). */
async function catalogFutsal(): Promise<CatalogModality> {
  const { data, error } = await serviceClient()
    .from('modalities')
    .select('id, key, name, default_config')
    .eq('key', 'futsal')
    .single();
  if (error) throw new Error(`Futsal não está no catálogo: ${error.message}`);
  const parsed = validateModalityConfig(data.default_config);
  if (!parsed.success) throw new Error(`default_config inválido: ${JSON.stringify(parsed.issues)}`);
  return { id: data.id, key: data.key, name: data.name, config: parsed.data };
}

/** A(s) modalidade(s) gravada(s) para o grupo. */
async function groupModalitiesOf(groupId: string) {
  const { data, error } = await serviceClient()
    .from('group_modalities')
    .select('id, modality_id, scale_min, scale_max, default_rating_pct, settings')
    .eq('group_id', groupId);
  if (error) throw new Error(`Falha ao ler group_modalities: ${error.message}`);
  return data;
}

/** A única modalidade do grupo (falha se não houver exatamente uma). */
async function onlyGroupModalityOf(groupId: string) {
  const rows = await groupModalitiesOf(groupId);
  if (rows.length !== 1) throw new Error(`Esperava 1 modalidade no grupo, há ${rows.length}`);
  return rows[0]!;
}

async function attributesOf(groupModalityId: string) {
  const { data, error } = await serviceClient()
    .from('group_modality_attributes')
    .select('id, key, label, weight, position, sort_order')
    .eq('group_modality_id', groupModalityId)
    .order('sort_order');
  if (error) throw new Error(`Falha ao ler atributos: ${error.message}`);
  return data;
}

async function membershipsOf(groupId: string) {
  const { data, error } = await serviceClient()
    .from('memberships')
    .select('id, profile_id, role, status')
    .eq('group_id', groupId);
  if (error) throw new Error(`Falha ao ler memberships: ${error.message}`);
  return data;
}

/** A participação (perfil de modalidade) do único membro do grupo. */
async function onlyModalityProfileOf(groupId: string) {
  const members = await membershipsOf(groupId);
  if (members.length !== 1) throw new Error(`Esperava 1 membro no grupo, há ${members.length}`);
  const { data, error } = await serviceClient()
    .from('member_modality_profiles')
    .select('id, group_modality_id, position, is_unrated')
    .eq('membership_id', members[0]!.id);
  if (error) throw new Error(`Falha ao ler member_modality_profiles: ${error.message}`);
  return data;
}

async function ratingsOf(memberModalityProfileId: string) {
  const { data, error } = await serviceClient()
    .from('ratings')
    .select('attribute_id, value')
    .eq('member_modality_profile_id', memberModalityProfileId);
  if (error) throw new Error(`Falha ao ler ratings: ${error.message}`);
  return data;
}

async function ratingChangesOf(memberModalityProfileId: string) {
  const { data, error } = await serviceClient()
    .from('rating_changes')
    .select('reason, changed_by')
    .eq('member_modality_profile_id', memberModalityProfileId);
  if (error) throw new Error(`Falha ao ler rating_changes: ${error.message}`);
  // Sem linhas, a auditoria nem rodou: falha aqui com uma mensagem clara, e não com "Set {} ≠ …".
  if (data.length === 0) throw new Error('Nenhuma linha de auditoria para a participação');
  return data;
}

async function groupCountCreatedBy(profileId: string) {
  const { count, error } = await serviceClient()
    .from('groups')
    .select('id', { count: 'exact', head: true })
    .eq('created_by', profileId);
  if (error) throw new Error(`Falha ao contar grupos: ${error.message}`);
  return count;
}

const MODALITY_UNAVAILABLE = {
  name: 'DomainError',
  code: 'VALIDATION_FAILED',
  details: { issues: [{ field: 'modalityId', reason: 'unavailable' }] },
};

// ---------------------------------------------------------------------------------------------

describe('createGroup — o que fica gravado', () => {
  const form = { name: 'Futsal de quinta', description: 'Quadra do clube, às 20h.' };
  let creator: TestUser;
  let futsal: CatalogModality;
  let created: GroupDetail;

  beforeAll(async () => {
    creator = await createTestUser();
    futsal = await catalogFutsal();
    created = await groupsOf(creator).createGroup({ ...form, modalityId: futsal.id });
  });

  it('grava o grupo com o nome e a descrição informados', async () => {
    const { data } = await serviceClient()
      .from('groups')
      .select('name, description')
      .eq('id', created.id)
      .single();
    expect(data).toEqual(form);
  });

  it('registra quem criou o grupo', async () => {
    const { data } = await serviceClient()
      .from('groups')
      .select('created_by')
      .eq('id', created.id)
      .single();
    expect(data?.created_by).toBe(creator.profileId);
  });

  it('o grupo tem exatamente uma modalidade, a escolhida (FR-008)', async () => {
    const rows = await groupModalitiesOf(created.id);
    expect(rows.map((row) => row.modality_id)).toEqual([futsal.id]);
  });

  it('a modalidade do grupo copia escala, nota padrão e parâmetros do padrão do catálogo (FR-025)', async () => {
    const groupModality = await onlyGroupModalityOf(created.id);
    expect({
      scale: { min: groupModality.scale_min, max: groupModality.scale_max },
      defaultRatingPct: groupModality.default_rating_pct,
      settings: groupModality.settings,
    }).toEqual({
      scale: futsal.config.scale,
      defaultRatingPct: futsal.config.defaultRatingPct,
      settings: futsal.config.settings,
    });
  });

  it('copia os atributos do padrão do catálogo (no futsal, os 6), com rótulo, peso, posição e ordem', async () => {
    const groupModality = await onlyGroupModalityOf(created.id);
    const attributes = await attributesOf(groupModality.id);

    const expected = [...futsal.config.attributes].sort((a, b) => a.sortOrder - b.sortOrder);
    expect(
      attributes.map((a) => ({
        key: a.key,
        label: a.label,
        weight: a.weight,
        position: a.position,
        sortOrder: a.sort_order,
      })),
    ).toEqual(expected);
  });

  it('o criador vira membro organizador e ativo (FR-009)', async () => {
    const members = await membershipsOf(created.id);
    expect(members.map(({ profile_id, role, status }) => ({ profile_id, role, status }))).toEqual([
      { profile_id: creator.profileId, role: 'organizer', status: 'active' },
    ]);
  });

  it('cria a participação do criador na modalidade do grupo, marcada como "não avaliado" (FR-028)', async () => {
    const groupModality = await onlyGroupModalityOf(created.id);
    const profiles = await onlyModalityProfileOf(created.id);
    expect(
      profiles.map(({ group_modality_id, is_unrated }) => ({ group_modality_id, is_unrated })),
    ).toEqual([{ group_modality_id: groupModality.id, is_unrated: true }]);
  });

  it('a posição da participação vem da configuração (é a posição avaliada pelos atributos)', async () => {
    const [profile] = await onlyModalityProfileOf(created.id);
    const configuredPositions = futsal.config.attributes.map((attribute) => attribute.position);
    expect(configuredPositions).toContain(profile?.position);
  });

  it('cria uma nota para cada atributo da modalidade do grupo', async () => {
    const groupModality = await onlyGroupModalityOf(created.id);
    const attributes = await attributesOf(groupModality.id);
    const [profile] = await onlyModalityProfileOf(created.id);
    const ratings = await ratingsOf(profile!.id);

    const ratedAttributeIds = ratings.map((rating) => rating.attribute_id).sort();
    expect(ratedAttributeIds).toEqual(attributes.map((attribute) => attribute.id).sort());
  });

  it('todas as notas começam com a nota padrão da configuração (no futsal, 60% de 0–100 = 60)', async () => {
    const [profile] = await onlyModalityProfileOf(created.id);
    const ratings = await ratingsOf(profile!.id);

    const expected = defaultRating(futsal.config.defaultRatingPct, futsal.config.scale);
    expect(new Set(ratings.map((rating) => rating.value))).toEqual(new Set([expected]));
  });

  it('as notas padrão ficam sem autor (updated_by nulo): quem as deu foi o sistema, não uma pessoa', async () => {
    const [profile] = await onlyModalityProfileOf(created.id);
    const { data } = await serviceClient()
      .from('ratings')
      .select('updated_by')
      .eq('member_modality_profile_id', profile!.id);

    expect(new Set(data?.map((rating) => rating.updated_by))).toEqual(new Set([null]));
  });

  it('a auditoria registra as notas iniciais com o motivo member_joined (princípio V)', async () => {
    const [profile] = await onlyModalityProfileOf(created.id);
    const changes = await ratingChangesOf(profile!.id);

    expect(new Set(changes.map((change) => change.reason))).toEqual(new Set(['member_joined']));
  });

  it('a auditoria registra quem criou o grupo como quem acionou as notas iniciais', async () => {
    const [profile] = await onlyModalityProfileOf(created.id);
    const changes = await ratingChangesOf(profile!.id);

    expect(new Set(changes.map((change) => change.changed_by))).toEqual(
      new Set([creator.profileId]),
    );
  });

  it('devolve o grupo criado, com quem criou como organizador e a modalidade escolhida', () => {
    expect(created).toMatchObject({
      name: form.name,
      description: form.description,
      myRole: 'organizer',
      modalities: [{ modality: { id: futsal.id, key: futsal.key, name: futsal.name } }],
    });
  });
});

describe('createGroup — recusa modalidade que não pode ser usada', () => {
  let unavailable: TestModality;

  beforeAll(async () => {
    unavailable = await createTestModality({ isAvailable: false });
  });

  it('recusa modalidade indisponível, com VALIDATION_FAILED no campo da modalidade', async () => {
    const creator = await createTestUser();

    const create = groupsOf(creator).createGroup({ name: 'Vôlei', modalityId: unavailable.id });

    await expect(create).rejects.toMatchObject(MODALITY_UNAVAILABLE);
  });

  it('recusa modalidade inexistente, com o mesmo VALIDATION_FAILED', async () => {
    const creator = await createTestUser();

    const create = groupsOf(creator).createGroup({
      name: 'Grupo fantasma',
      modalityId: crypto.randomUUID(),
    });

    await expect(create).rejects.toMatchObject(MODALITY_UNAVAILABLE);
  });

  it('a recusa não deixa grupo criado pela metade (a criação é uma transação)', async () => {
    const creator = await createTestUser();

    await groupsOf(creator)
      .createGroup({ name: 'Vôlei', modalityId: unavailable.id })
      .catch(() => undefined); // a recusa em si é conferida no primeiro caso deste bloco

    expect(await groupCountCreatedBy(creator.profileId)).toBe(0);
  });
});

describe('listAvailableModalities — só as disponíveis (FR-008)', () => {
  let viewer: TestUser;
  let futsal: CatalogModality;
  let unavailable: TestModality;

  beforeAll(async () => {
    viewer = await createTestUser();
    futsal = await catalogFutsal();
    unavailable = await createTestModality({ isAvailable: false });
  });

  it('lista o futsal, que está disponível', async () => {
    const listed = await groupsOf(viewer).listAvailableModalities();
    expect(listed).toContainEqual({ id: futsal.id, key: futsal.key, name: futsal.name });
  });

  it('não lista modalidade indisponível', async () => {
    const listed = await groupsOf(viewer).listAvailableModalities();
    expect(listed.map((modality) => modality.id)).not.toContain(unavailable.id);
  });
});
