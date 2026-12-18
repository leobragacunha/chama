// T069 — E2E da lista de membros (US4), num navegador de verdade. Escrito ANTES da página: falha até
// ela existir. Referências: spec US4 (cenário 1), FR-022, FR-028.
//
// Um teste = um cenário. O grupo é preparado uma vez (pelo adaptador e pelo cliente de serviço) e os
// cenários só LEEM: organizador ainda "não avaliado" (como a create_group deixa) e um jogador já
// avaliado. Quem não é membro fica para a T070 (página "sem acesso").
//
// Textos procurados: membersTexts, groupHomeTexts e roleLabels de src/app/strings/pt-BR.ts.
//
// Pré-requisitos: Supabase local rodando (`npm run supabase:up`).
import { expect, test, type Page } from '@playwright/test';
import { loadEnv } from 'vite';
import type { GroupDetail } from '@/data/ports';
import { createSupabaseGroups } from '@/data/supabase/groups';
import { groupHomeTexts, membersTexts, pageTitles, roleLabels } from '@/app/strings/pt-BR';
import {
  cleanupTestData,
  createTestUser,
  serviceClient,
  type TestUser,
} from '../integration/helpers/supabase';
import { openSignedIn } from './helpers/session';

// Os utilitários de conta leem as variáveis de .env.local (inclusive a chave secreta, que fica só
// neste processo do Node e nunca chega ao navegador).
Object.assign(process.env, loadEnv('test', process.cwd(), ''));

let organizer: TestUser;
let player: TestUser;
let group: GroupDetail;

test.beforeAll(async () => {
  [organizer, player] = await Promise.all([
    createTestUser({ name: 'Bruno Costa' }),
    createTestUser({ name: 'Ana Souza' }),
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

  // Jogador já avaliado: participação sem a marca "não avaliado". A posição vem da configuração.
  const groupModalityId = group.modalities[0]!.groupModalityId;
  const { data: membership, error: membershipError } = await admin
    .from('memberships')
    .insert({ group_id: group.id, profile_id: player.profileId, role: 'player', status: 'active' })
    .select('id')
    .single();
  if (membershipError) throw new Error(`Falha ao adicionar jogador: ${membershipError.message}`);
  const { data: attribute, error: attributeError } = await admin
    .from('group_modality_attributes')
    .select('position')
    .eq('group_modality_id', groupModalityId)
    .limit(1)
    .single();
  if (attributeError) throw new Error(`Falha ao ler atributo: ${attributeError.message}`);
  const profile = await admin.from('member_modality_profiles').insert({
    membership_id: membership.id,
    group_modality_id: groupModalityId,
    position: attribute.position,
    is_unrated: false,
  });
  if (profile.error) throw new Error(`Falha ao criar participação: ${profile.error.message}`);
});

test.afterAll(async () => {
  await cleanupTestData();
});

// ---------------------------------------------------------------------------------------------

test('da página do grupo, o link "Membros" leva à lista de membros', async ({ page }) => {
  await openSignedIn(page, player);
  await page.goto(`/grupos/${group.id}`);

  await page.getByRole('link', { name: groupHomeTexts.members }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(pageTitles.members);
});

test('mostra cada membro com o papel dele (FR-022)', async ({ page }) => {
  await openMembers(page, player);

  await expect(memberRow(page, 'Bruno Costa')).toContainText(roleLabels.organizer);
  await expect(memberRow(page, 'Ana Souza')).toContainText(roleLabels.player);
});

test('quem ainda não foi avaliado aparece com a marca "Não avaliado" (FR-028)', async ({
  page,
}) => {
  await openMembers(page, player);

  await expect(memberRow(page, 'Bruno Costa')).toContainText(membersTexts.unrated);
});

test('quem já foi avaliado aparece sem a marca', async ({ page }) => {
  await openMembers(page, player);
  // Ponto de sincronia: a lista já carregou.
  await expect(memberRow(page, 'Ana Souza')).toBeVisible();

  await expect(memberRow(page, 'Ana Souza')).not.toContainText(membersTexts.unrated);
});

// ---------------------------------------------------------------------------------------------

async function openMembers(page: Page, user: TestUser) {
  await openSignedIn(page, user);
  await page.goto(`/grupos/${group.id}/membros`);
}

/** A linha de um membro na lista, achada pelo nome. */
function memberRow(page: Page, name: string) {
  return page
    .getByRole('list', { name: membersTexts.list })
    .getByRole('listitem')
    .filter({ hasText: name });
}
