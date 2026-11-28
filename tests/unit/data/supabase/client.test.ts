import { describe, expect, it } from 'vitest';
import { createSupabaseClient, readSupabaseConfig } from '@/data/supabase/client';

const valid = {
  VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_exemplo123',
};

describe('readSupabaseConfig', () => {
  it('lê URL e chave publicável quando estão corretas', () => {
    expect(readSupabaseConfig(valid)).toEqual({
      url: 'http://127.0.0.1:54321',
      publishableKey: 'sb_publishable_exemplo123',
    });
  });

  it('variável faltando: diz qual é e onde configurar', () => {
    expect(() => readSupabaseConfig({ ...valid, VITE_SUPABASE_URL: undefined })).toThrow(
      /VITE_SUPABASE_URL.*\.env\.local/s,
    );
    expect(() => readSupabaseConfig({ ...valid, VITE_SUPABASE_PUBLISHABLE_KEY: '' })).toThrow(
      /VITE_SUPABASE_PUBLISHABLE_KEY.*\.env\.local/s,
    );
  });

  it('recusa URL inválida', () => {
    expect(() => readSupabaseConfig({ ...valid, VITE_SUPABASE_URL: 'localhost:54321' })).toThrow(
      /VITE_SUPABASE_URL/,
    );
  });

  it('SEGURANÇA: recusa a chave secreta, que nunca pode ir para o navegador', () => {
    expect(() =>
      readSupabaseConfig({ ...valid, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc123' }),
    ).toThrow(/secreta/);
  });

  it('SEGURANÇA: a mensagem de erro nunca repete o valor da chave', () => {
    const secret = 'sb_secret_NAO_PODE_APARECER';
    expect(() => readSupabaseConfig({ ...valid, VITE_SUPABASE_PUBLISHABLE_KEY: secret })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(secret) as unknown }),
    );
  });

  it('SEGURANÇA: recusa as chaves antigas (eyJ...), porque a secreta antiga tem o mesmo formato', () => {
    // A "anon key" e a "service_role key" antigas são ambas JWT e começam com "eyJ".
    // Só aceitamos o formato novo e inconfundível: sb_publishable_...
    expect(() =>
      readSupabaseConfig({ ...valid, VITE_SUPABASE_PUBLISHABLE_KEY: 'eyJhbGciOiJIUzI1NiJ9.e30.x' }),
    ).toThrow(/sb_publishable_/);
  });
});

describe('createSupabaseClient', () => {
  it('cria um cliente com os serviços que o adaptador usa (sem fazer nenhuma chamada de rede)', () => {
    const client = createSupabaseClient(readSupabaseConfig(valid));

    expect(typeof client.auth.getSession).toBe('function');
    expect(typeof client.from).toBe('function');
    expect(typeof client.rpc).toBe('function');
    expect(typeof client.functions.invoke).toBe('function');
    expect(typeof client.storage.from).toBe('function');
  });
});
