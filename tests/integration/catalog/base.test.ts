// T035 — Testes de integração da base: catálogo de modalidades e nota padrão.
// Precisa do Supabase local rodando (`npx supabase start`).
//
// Estes testes VERIFICAM o que as migrações já criaram (0001 default_rating, 0012 futsal).
// Cada um tem um único motivo para falhar:
//   - "visível para usuário logado" usa um cliente LOGADO (é o que o app vê, com RLS);
//   - os de CONTEÚDO usam o cliente de serviço, para que uma permissão não confunda o resultado.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { validateModalityConfig } from '@/domain/modality/config-schema';
import { defaultRating } from '@/domain/modality/scale';
import futsalCatalog from '../../../supabase/catalog/futsal.json';
import { cleanupTestData, createTestUser, serviceClient, type TestUser } from '../helpers/supabase';

/** Lê o default_config do futsal direto do banco (cliente de serviço: sem RLS no caminho). */
async function readFutsalDefaultConfig(): Promise<unknown> {
  const { data, error } = await serviceClient()
    .from('modalities')
    .select('default_config')
    .eq('key', 'futsal')
    .single();
  if (error) throw new Error(`não foi possível ler o futsal: ${error.message}`);
  return data.default_config;
}

describe('catálogo de modalidades', () => {
  let user: TestUser;

  beforeAll(async () => {
    user = await createTestUser();
  });
  afterAll(cleanupTestData);

  it('um usuário logado vê o futsal como modalidade disponível', async () => {
    const { data, error } = await user.client
      .from('modalities')
      .select('key')
      .eq('is_available', true);

    expect(error).toBeNull();
    expect(data?.map((modality) => modality.key)).toEqual(['futsal']);
  });

  it('a configuração do futsal gravada no banco passa no esquema do domínio', async () => {
    const result = validateModalityConfig(await readFutsalDefaultConfig());
    expect(result).toEqual(expect.objectContaining({ success: true }));
  });

  it('a configuração do futsal gravada no banco é IGUAL a supabase/catalog/futsal.json', async () => {
    // A migração 0012 é uma cópia do arquivo; se alguém mudar um sem o outro, este teste avisa.
    expect(await readFutsalDefaultConfig()).toEqual(futsalCatalog);
  });
});

// Amostra: escalas do enunciado (0–100, 0–5, 1–5, 1–10) e 0–50, onde mora a armadilha do ponto
// flutuante (57% de 50 = 28,5). Percentuais com empates (,5), decimais e os limites 0 e 100.
const SCALES = [
  { min: 0, max: 100 },
  { min: 0, max: 5 },
  { min: 1, max: 5 },
  { min: 1, max: 10 },
  { min: 0, max: 50 },
];
const PERCENTAGES = [0, 50, 57, 60, 62.57, 65, 75, 100];
const SAMPLE = SCALES.flatMap((scale) => PERCENTAGES.map((pct) => ({ pct, scale })));

describe('default_rating (SQL) × defaultRating (domínio)', () => {
  // Cada combinação é um caso separado: se uma divergir, o nome do caso diz qual.
  it.each(SAMPLE)(
    '$pct% da escala $scale.min–$scale.max dá o mesmo valor no banco e no domínio',
    async ({ pct, scale }) => {
      const { data, error } = await serviceClient().rpc('default_rating', {
        pct,
        scale_min: scale.min,
        scale_max: scale.max,
      });

      expect(error).toBeNull();
      expect(data).toBe(defaultRating(pct, scale));
    },
  );
});
