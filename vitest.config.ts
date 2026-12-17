// Configuração do Vitest (research R14: pirâmide de testes).
// Três "projetos" separados, cada um com uma pasta e uma pergunta:
//   unit        → tests/unit/        "Esta regra calcula certo?"            (rápido, sem banco)
//   property    → tests/property/    "Esta regra vale para QUALQUER entrada?" (fast-check, sem banco)
//   integration → tests/integration/ "O banco e as permissões se comportam como o domínio espera?"
//                                    (precisa do Supabase local rodando: `npx supabase start`)
// Os testes E2E (Playwright, tests/e2e/) NÃO rodam aqui; têm configuração própria (T006).
import { loadEnv } from 'vite';
import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      // Enquanto as pastas ainda estão vazias, "nenhum teste" não é erro.
      passWithNoTests: true,
      projects: [
        {
          extends: true, // herda plugins e o atalho "@/" do vite.config.ts
          test: {
            name: 'unit',
            include: ['tests/unit/**/*.test.ts'],
            environment: 'node',
          },
        },
        {
          extends: true,
          test: {
            name: 'property',
            include: ['tests/property/**/*.property.test.ts'],
            environment: 'node',
          },
        },
        {
          extends: true,
          test: {
            name: 'integration',
            include: ['tests/integration/**/*.test.ts'],
            environment: 'node',
            // Carrega .env e .env.local (prefixo '' = TODAS as variáveis, inclusive a chave secreta
            // SUPABASE_SECRET_KEY, sem VITE_). Só este projeto recebe a chave secreta; o app nunca.
            env: loadEnv('test', process.cwd(), ''),
            // Todos os arquivos usam o MESMO banco local: rodar um por vez evita que um teste
            // apague ou altere os dados de outro no meio da execução.
            fileParallelism: false,
            // Chamadas reais ao banco são mais lentas que uma função pura.
            testTimeout: 20_000,
            hookTimeout: 30_000,
          },
        },
      ],
    },
  }),
);
