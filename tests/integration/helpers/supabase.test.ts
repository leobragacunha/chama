// T034 — Testes dos UTILITÁRIOS de integração. Se a preparação ou a limpeza falharem em silêncio,
// todos os testes de integração seguintes ficam contaminados; por isso elas também são testadas.
// Precisa do Supabase local rodando (`npx supabase start`).
import { afterAll, describe, expect, it } from 'vitest';
import {
  anonClient,
  cleanupTestData,
  createTestModality,
  createTestUser,
  readIntegrationEnv,
  serviceClient,
} from './supabase';

afterAll(cleanupTestData);

const LOCAL_ENV = {
  VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x',
  SUPABASE_SECRET_KEY: 'sb_secret_x',
};

describe('readIntegrationEnv — proteções', () => {
  it('aceita o Supabase local', () => {
    expect(readIntegrationEnv(LOCAL_ENV).url).toBe('http://127.0.0.1:54321');
  });

  it('recusa rodar contra um Supabase que não é local (protege dados de produção)', () => {
    const env = { ...LOCAL_ENV, VITE_SUPABASE_URL: 'https://abc.supabase.co' };
    expect(() => readIntegrationEnv(env)).toThrow(/Supabase LOCAL/);
  });

  it('recusa quando a chave secreta não está configurada, dizendo qual variável falta', () => {
    const env = { ...LOCAL_ENV, SUPABASE_SECRET_KEY: undefined };
    expect(() => readIntegrationEnv(env)).toThrow(/SUPABASE_SECRET_KEY/);
  });

  it('recusa uma chave que não é secreta no lugar da secreta', () => {
    const env = { ...LOCAL_ENV, SUPABASE_SECRET_KEY: 'sb_publishable_x' };
    expect(() => readIntegrationEnv(env)).toThrow(/sb_secret_/);
  });
});

describe('createTestUser', () => {
  it('cria o perfil com o nome e o nome de usuário pedidos', async () => {
    const user = await createTestUser({ name: 'Carla Teste' });

    const { data } = await serviceClient()
      .from('profiles')
      .select('name, username')
      .eq('id', user.profileId)
      .single<{ name: string; username: string }>();
    expect(data).toEqual({ name: 'Carla Teste', username: user.username });
  });

  it('devolve um cliente já logado como esse usuário', async () => {
    const user = await createTestUser();

    const { data } = await user.client.auth.getUser();
    expect(data.user?.id).toBe(user.authUserId);
  });

  it('cada usuário criado tem um e-mail diferente', async () => {
    const first = await createTestUser();
    const second = await createTestUser();

    expect(first.email).not.toBe(second.email);
  });
});

describe('createTestModality', () => {
  it('cria a modalidade com a disponibilidade pedida', async () => {
    const modality = await createTestModality({ isAvailable: false });

    const { data } = await serviceClient()
      .from('modalities')
      .select('is_available')
      .eq('id', modality.id)
      .single();
    expect(data?.is_available).toBe(false);
  });
});

describe('anonClient', () => {
  it('não tem sessão (é um visitante)', async () => {
    const { data } = await anonClient().auth.getSession();
    expect(data.session).toBeNull();
  });
});

describe('cleanupTestData', () => {
  it('apaga a conta de teste do Auth', async () => {
    const user = await createTestUser();

    await cleanupTestData();

    const { data } = await serviceClient().auth.admin.getUserById(user.authUserId);
    expect(data.user).toBeNull();
  });

  it('apaga o perfil da conta de teste', async () => {
    const user = await createTestUser();

    await cleanupTestData();

    const { count } = await serviceClient()
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('id', user.profileId);
    expect(count).toBe(0);
  });

  it('apaga os grupos criados pela conta de teste (que impediriam apagar o perfil)', async () => {
    const user = await createTestUser();
    const { data: group } = await serviceClient()
      .from('groups')
      .insert({ name: 'Grupo da limpeza', created_by: user.profileId })
      .select('id')
      .single<{ id: string }>();

    await cleanupTestData();

    const { count } = await serviceClient()
      .from('groups')
      .select('id', { count: 'exact', head: true })
      .eq('id', group!.id);
    expect(count).toBe(0);
  });

  it('apaga as modalidades de teste do catálogo', async () => {
    const modality = await createTestModality({ isAvailable: false });

    await cleanupTestData();

    const { count } = await serviceClient()
      .from('modalities')
      .select('id', { count: 'exact', head: true })
      .eq('id', modality.id);
    expect(count).toBe(0);
  });

  it('não apaga modalidades que não são de teste (o futsal do catálogo continua lá)', async () => {
    await cleanupTestData();

    const { count } = await serviceClient()
      .from('modalities')
      .select('id', { count: 'exact', head: true })
      .eq('key', 'futsal');
    expect(count).toBe(1);
  });

  it('não apaga contas que não são de teste', async () => {
    // Preparação: uma conta "de verdade" (e-mail fora do padrão dos testes), criada só para este caso.
    const admin = serviceClient();
    const { data: created } = await admin.auth.admin.createUser({
      email: `real-${crypto.randomUUID().slice(0, 8)}@exemplo.com`,
      password: 'senha-real-123',
      email_confirm: true,
      user_metadata: { name: 'Pessoa Real' },
    });
    const realId = created.user!.id;

    try {
      await cleanupTestData();

      const { data } = await admin.auth.admin.getUserById(realId);
      expect(data.user?.id).toBe(realId);
    } finally {
      // Desfaz a preparação deste caso (perfil primeiro: ele referencia a conta).
      await admin.from('profiles').delete().eq('auth_user_id', realId);
      await admin.auth.admin.deleteUser(realId);
    }
  });
});
