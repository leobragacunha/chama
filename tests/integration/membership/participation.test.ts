// T074 — Testes de integração da edição de participação (escritos ANTES do código: falham até a
// T076 e a T078). Referências: FR-006, FR-020, FR-028, FR-029a, spec US5 (cenários 5 e 6),
// princípio II (regras da modalidade são dados), princípio V (auditoria de notas),
// contracts/data-layer.md (MembershipPort.updateParticipation, ParticipationInput).
//
// O que está sendo testado: o ADAPTADOR MembershipPort (src/data/supabase/memberships.ts, T078)
// falando com o Supabase LOCAL de verdade, inclusive a RPC `update_participation` (T076). Clientes
// LOGADOS (RLS valendo); o cliente de serviço só PREPARA e OBSERVA.
//
// Contrato esperado da T076/T078:
//   updateParticipation(groupId, membershipId, { groupModalityId, position?, ratings? })
//   - tudo numa transação: se uma nota é recusada, nenhuma é gravada;
//   - cada nota que muda gera UMA linha em rating_changes com changed_by = quem editou e
//     reason = 'manual' (gatilho da 0011);
//   - salvar notas tira a marca "não avaliado" (decidido em 2026-12-21: o organizador revisou o
//     membro, mesmo que só uma nota tenha mudado);
//   - posição: só as que existem nos atributos da modalidade do grupo (decidido em 2026-12-21);
//   - recusas (VALIDATION_FAILED com { field, reason }):
//       nota fora da escala   → { field: 'value', reason: 'out_of_scale' } (o mesmo do gatilho 0004)
//       nota não inteira      → { field: 'value', reason: 'not_integer' }
//       atributo de fora      → { field: 'attributeId', reason: 'unknown_attribute' }
//       posição de fora       → { field: 'position', reason: 'unknown_position' }
//   - jogador → FORBIDDEN; quem não é membro → NOT_A_MEMBER; vínculo inativo ou de outro grupo →
//     NOT_A_MEMBER (os mesmos códigos da T072).
//
// Preparação: só as 3 contas que AGEM fazem login; o membro editado existe só como dado. Cada
// bloco usa um grupo PRÓPRIO, e a edição que vários casos leem acontece UMA vez no beforeAll.
//
// Nada de futsal fixo: escala, nota padrão, atributos e posições vêm do próprio grupo. A posição
// "nova" é um atributo criado pelo teste, com nome aleatório.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { MemberDetail } from '@/data/ports';
import { createSupabaseGroups } from '@/data/supabase/groups';
import { createSupabaseMemberships } from '@/data/supabase/memberships';
import { defaultRating } from '@/domain/modality/scale';
import { cleanupTestData, createTestUser, serviceClient, type TestUser } from '../helpers/supabase';

afterAll(cleanupTestData);

let organizer: TestUser;
let player: TestUser;
let outsider: TestUser;
let target: TestUser;
let futsalId: string;

beforeAll(async () => {
  [organizer, player, outsider, target] = await Promise.all([
    createTestUser(),
    createTestUser(),
    createTestUser(),
    createTestUser({ name: 'Alvo Original', signIn: false }),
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

function validationFailure(field: string, reason: string) {
  return {
    name: 'DomainError',
    code: 'VALIDATION_FAILED',
    details: { issues: [{ field, reason }] },
  };
}

async function newGroup() {
  const group = await createSupabaseGroups(() => organizer.client).createGroup({
    name: `Grupo ${crypto.randomUUID().slice(0, 8)}`,
    modalityId: futsalId,
  });
  return group.id;
}

/** A modalidade do grupo, a escala e os atributos, em ordem. */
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
    .select('id, key, position')
    .eq('group_modality_id', modality.id)
    .order('sort_order');
  if (attributesError) throw new Error(`Falha ao ler atributos: ${attributesError.message}`);
  const scale = { min: modality.scale_min, max: modality.scale_max };
  return {
    id: modality.id,
    scale,
    defaultValue: defaultRating(modality.default_rating_pct, scale),
    attributes,
  };
}

type GroupModality = Awaited<ReturnType<typeof groupModalityOf>>;

/**
 * Membro ativo com participação "não avaliado" e a nota padrão em todos os atributos, como fica
 * quem acabou de entrar. Inserir as notas aciona o gatilho de auditoria (0011): essas linhas de
 * histórico são da preparação (changed_by nulo) e os casos contam só as do organizador.
 */
async function addUnratedMember(groupId: string, user: TestUser, status: 'active' | 'left') {
  const admin = serviceClient();
  const row =
    status === 'active'
      ? { role: 'player' as const, status: 'active' as const }
      : {
          role: 'player' as const,
          status: 'inactive' as const,
          inactive_reason: 'left' as const,
          left_at: new Date().toISOString(),
        };
  const { data: membership, error } = await admin
    .from('memberships')
    .insert({ group_id: groupId, profile_id: user.profileId, ...row })
    .select('id')
    .single();
  if (error) throw new Error(`Falha ao adicionar membro: ${error.message}`);

  const modality = await groupModalityOf(groupId);
  const { data: profile, error: profileError } = await admin
    .from('member_modality_profiles')
    .insert({
      membership_id: membership.id,
      group_modality_id: modality.id,
      position: modality.attributes[0]!.position,
      is_unrated: true,
    })
    .select('id')
    .single();
  if (profileError) throw new Error(`Falha ao criar participação: ${profileError.message}`);
  const ratings = await admin.from('ratings').insert(
    modality.attributes.map((attribute) => ({
      member_modality_profile_id: profile.id,
      attribute_id: attribute.id,
      value: modality.defaultValue,
    })),
  );
  if (ratings.error) throw new Error(`Falha ao criar notas: ${ratings.error.message}`);
  return { membershipId: membership.id, modalityProfileId: profile.id, modality };
}

/** Uma nota diferente da padrão e dentro da escala (o máximo, ou o mínimo se o padrão for o máximo). */
function changedValue(modality: GroupModality) {
  return modality.defaultValue === modality.scale.max ? modality.scale.min : modality.scale.max;
}

async function ratingsOf(modalityProfileId: string) {
  const { data, error } = await serviceClient()
    .from('ratings')
    .select('attribute_id, value')
    .eq('member_modality_profile_id', modalityProfileId);
  if (error) throw new Error(`Falha ao ler notas: ${error.message}`);
  return new Map(data.map((rating) => [rating.attribute_id, rating.value]));
}

async function modalityProfileOf(modalityProfileId: string) {
  const { data, error } = await serviceClient()
    .from('member_modality_profiles')
    .select('position, is_unrated')
    .eq('id', modalityProfileId)
    .single();
  if (error) throw new Error(`Falha ao ler participação: ${error.message}`);
  return data;
}

/** Linhas de histórico gravadas por uma pessoa (as da preparação têm changed_by nulo). */
async function historyBy(modalityProfileId: string, profileId: string) {
  const { data, error } = await serviceClient()
    .from('rating_changes')
    .select('attribute_key, old_value, new_value, changed_by, reason')
    .eq('member_modality_profile_id', modalityProfileId)
    .eq('changed_by', profileId);
  if (error) throw new Error(`Falha ao ler rating_changes: ${error.message}`);
  return data;
}

// ---------------------------------------------------------------------------------------------
// Editar notas (FR-020, princípio V)
// ---------------------------------------------------------------------------------------------

describe('updateParticipation — o organizador edita uma nota', () => {
  let modalityProfileId: string;
  let modality: GroupModality;
  let editedAttributeId: string;
  let newValue: number;
  let returned: MemberDetail;

  beforeAll(async () => {
    const groupId = await newGroup();
    const member = await addUnratedMember(groupId, target, 'active');
    ({ modalityProfileId, modality } = member);
    editedAttributeId = modality.attributes[0]!.id;
    newValue = changedValue(modality);

    returned = await membersOf(organizer).updateParticipation(groupId, member.membershipId, {
      groupModalityId: modality.id,
      ratings: [{ attributeId: editedAttributeId, value: newValue }],
    });
  });

  it('a nota editada é gravada', async () => {
    expect((await ratingsOf(modalityProfileId)).get(editedAttributeId)).toBe(newValue);
  });

  it('as notas que não vieram na edição continuam iguais', async () => {
    const ratings = await ratingsOf(modalityProfileId);
    const others = modality.attributes.slice(1).map((attribute) => ratings.get(attribute.id));
    expect(others).toEqual(modality.attributes.slice(1).map(() => modality.defaultValue));
  });

  it('gera UMA linha de histórico por nota alterada, com valor antigo e novo', async () => {
    const history = await historyBy(modalityProfileId, organizer.profileId);
    expect(history.map((row) => [row.attribute_key, row.old_value, row.new_value])).toEqual([
      [modality.attributes[0]!.key, modality.defaultValue, newValue],
    ]);
  });

  it('o histórico registra quem alterou e o motivo "manual"', async () => {
    const [row] = await historyBy(modalityProfileId, organizer.profileId);
    expect(row).toMatchObject({ changed_by: organizer.profileId, reason: 'manual' });
  });

  it('salvar notas tira a marca "não avaliado"', async () => {
    expect((await modalityProfileOf(modalityProfileId)).is_unrated).toBe(false);
  });

  it('devolve o membro já com a nota nova', () => {
    const profile = returned.modalityProfiles.find((p) => p.groupModalityId === modality.id);
    const rating = profile?.ratings.find((r) => r.attributeId === editedAttributeId);
    expect(rating?.value).toBe(newValue);
  });
});

// ---------------------------------------------------------------------------------------------
// Editar posição (princípio II: só as posições da configuração)
// ---------------------------------------------------------------------------------------------

describe('updateParticipation — posição', () => {
  it('muda para outra posição que existe na configuração do grupo', async () => {
    const groupId = await newGroup();
    const { membershipId, modalityProfileId, modality } = await addUnratedMember(
      groupId,
      target,
      'active',
    );
    // Uma segunda posição avaliada no grupo, criada pelo teste (o padrão pode ter só uma).
    const newPosition = `pos_${crypto.randomUUID().slice(0, 8)}`;
    const { error } = await serviceClient()
      .from('group_modality_attributes')
      .insert({
        group_modality_id: modality.id,
        key: `attr_${crypto.randomUUID().slice(0, 8).replaceAll('-', '')}`,
        label: 'Atributo de teste',
        weight: 1,
        position: newPosition,
      });
    if (error) throw new Error(`Falha ao criar atributo: ${error.message}`);

    await membersOf(organizer).updateParticipation(groupId, membershipId, {
      groupModalityId: modality.id,
      position: newPosition,
    });

    expect((await modalityProfileOf(modalityProfileId)).position).toBe(newPosition);
  });

  it('posição que nenhum atributo do grupo avalia: VALIDATION_FAILED (unknown_position)', async () => {
    const groupId = await newGroup();
    const { membershipId, modality } = await addUnratedMember(groupId, target, 'active');

    await expect(
      membersOf(organizer).updateParticipation(groupId, membershipId, {
        groupModalityId: modality.id,
        position: `inexistente_${crypto.randomUUID().slice(0, 8)}`,
      }),
    ).rejects.toMatchObject(validationFailure('position', 'unknown_position'));
  });
});

// ---------------------------------------------------------------------------------------------
// Notas recusadas (FR-029a)
// ---------------------------------------------------------------------------------------------

describe('updateParticipation — notas recusadas', () => {
  let groupId: string;
  let membershipId: string;
  let modality: GroupModality;

  beforeAll(async () => {
    groupId = await newGroup();
    ({ membershipId, modality } = await addUnratedMember(groupId, target, 'active'));
  });

  function editRating(value: number, attributeId = modality.attributes[0]!.id) {
    return membersOf(organizer).updateParticipation(groupId, membershipId, {
      groupModalityId: modality.id,
      ratings: [{ attributeId, value }],
    });
  }

  it('acima do máximo da escala: VALIDATION_FAILED (out_of_scale)', async () => {
    await expect(editRating(modality.scale.max + 1)).rejects.toMatchObject(
      validationFailure('value', 'out_of_scale'),
    );
  });

  it('abaixo do mínimo da escala: VALIDATION_FAILED (out_of_scale)', async () => {
    await expect(editRating(modality.scale.min - 1)).rejects.toMatchObject(
      validationFailure('value', 'out_of_scale'),
    );
  });

  it('nota não inteira: VALIDATION_FAILED (not_integer)', async () => {
    await expect(editRating(modality.scale.min + 0.5)).rejects.toMatchObject(
      validationFailure('value', 'not_integer'),
    );
  });

  it('atributo que não é da modalidade do grupo: VALIDATION_FAILED (unknown_attribute)', async () => {
    const otherGroupModality = await groupModalityOf(await newGroup());
    await expect(
      editRating(modality.defaultValue, otherGroupModality.attributes[0]!.id),
    ).rejects.toMatchObject(validationFailure('attributeId', 'unknown_attribute'));
  });
});

describe('updateParticipation — uma nota recusada cancela a edição inteira', () => {
  let modalityProfileId: string;
  let ratingsBefore: Map<string, number>;

  beforeAll(async () => {
    const groupId = await newGroup();
    const member = await addUnratedMember(groupId, target, 'active');
    const { modality } = member;
    modalityProfileId = member.modalityProfileId;
    ratingsBefore = await ratingsOf(modalityProfileId);

    // A primeira nota é válida; a segunda, não. Nenhuma das duas pode ficar gravada.
    const attempt = membersOf(organizer).updateParticipation(groupId, member.membershipId, {
      groupModalityId: modality.id,
      ratings: [
        { attributeId: modality.attributes[0]!.id, value: changedValue(modality) },
        { attributeId: modality.attributes[1]!.id, value: modality.scale.max + 1 },
      ],
    });
    await expect(attempt).rejects.toMatchObject(validationFailure('value', 'out_of_scale'));
  });

  it('nenhuma nota muda', async () => {
    expect(await ratingsOf(modalityProfileId)).toEqual(ratingsBefore);
  });

  it('nenhuma linha de histórico é gravada', async () => {
    expect(await historyBy(modalityProfileId, organizer.profileId)).toEqual([]);
  });

  it('a marca "não avaliado" continua', async () => {
    expect((await modalityProfileOf(modalityProfileId)).is_unrated).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------
// Quem pode editar (FR-020)
// ---------------------------------------------------------------------------------------------

describe('updateParticipation — quem não pode', () => {
  it('jogador não edita outro membro: FORBIDDEN', async () => {
    const groupId = await newGroup();
    const { error } = await serviceClient().from('memberships').insert({
      group_id: groupId,
      profile_id: player.profileId,
      role: 'player',
      status: 'active',
    });
    if (error) throw new Error(`Falha ao adicionar jogador: ${error.message}`);
    const { membershipId, modality } = await addUnratedMember(groupId, target, 'active');

    await expect(
      membersOf(player).updateParticipation(groupId, membershipId, {
        groupModalityId: modality.id,
        ratings: [{ attributeId: modality.attributes[0]!.id, value: changedValue(modality) }],
      }),
    ).rejects.toMatchObject(refusal('FORBIDDEN'));
  });

  it('quem não é membro do grupo: NOT_A_MEMBER', async () => {
    const groupId = await newGroup();
    const { membershipId, modality } = await addUnratedMember(groupId, target, 'active');

    await expect(
      membersOf(outsider).updateParticipation(groupId, membershipId, {
        groupModalityId: modality.id,
        ratings: [{ attributeId: modality.attributes[0]!.id, value: changedValue(modality) }],
      }),
    ).rejects.toMatchObject(refusal('NOT_A_MEMBER'));
  });

  it('vínculo inativo (saiu do grupo): NOT_A_MEMBER', async () => {
    const groupId = await newGroup();
    const { membershipId, modality } = await addUnratedMember(groupId, target, 'left');

    await expect(
      membersOf(organizer).updateParticipation(groupId, membershipId, {
        groupModalityId: modality.id,
        ratings: [{ attributeId: modality.attributes[0]!.id, value: changedValue(modality) }],
      }),
    ).rejects.toMatchObject(refusal('NOT_A_MEMBER'));
  });

  it('vínculo de OUTRO grupo, mesmo do mesmo organizador: NOT_A_MEMBER', async () => {
    const groupId = await newGroup();
    const otherGroupId = await newGroup();
    const { membershipId, modality } = await addUnratedMember(otherGroupId, target, 'active');

    await expect(
      membersOf(organizer).updateParticipation(groupId, membershipId, {
        groupModalityId: modality.id,
        ratings: [{ attributeId: modality.attributes[0]!.id, value: changedValue(modality) }],
      }),
    ).rejects.toMatchObject(refusal('NOT_A_MEMBER'));
  });
});

// ---------------------------------------------------------------------------------------------
// Dados de conta não são do organizador (FR-006, cenário 6)
// ---------------------------------------------------------------------------------------------

describe('dados de conta — o organizador não altera os de outro membro', () => {
  it('atualizar o nome de um membro direto na tabela profiles não muda nada (RLS)', async () => {
    const groupId = await newGroup();
    await addUnratedMember(groupId, target, 'active');

    await organizer.client
      .from('profiles')
      .update({ name: 'Nome trocado pelo organizador' })
      .eq('id', target.profileId);

    const { data, error } = await serviceClient()
      .from('profiles')
      .select('name')
      .eq('id', target.profileId)
      .single();
    if (error) throw new Error(`Falha ao ler perfil: ${error.message}`);
    expect(data.name).toBe('Alvo Original');
  });
});
