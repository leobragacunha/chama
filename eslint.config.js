// Configuração do ESLint (formato "flat", ESLint 9+).
// Além das regras de qualidade, este arquivo faz valer a ARQUITETURA do projeto (plan.md, research R4):
//   1. Só src/data/supabase/** pode importar o Supabase (camada de dados substituível).
//   2. src/domain/** é TypeScript puro: não importa React, bibliotecas de UI/dados, nem src/app ou src/data.
import { defineConfig } from 'eslint/config';
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import prettier from 'eslint-config-prettier';

const supabaseRestriction = {
  group: ['@supabase/*'],
  message:
    'Somente src/data/supabase/ pode importar o Supabase. Use as portas de src/data/ports.ts (research R4).',
};

export default defineConfig(
  {
    ignores: [
      'dist/',
      'build/',
      'coverage/',
      'supabase/.temp/',
      '.specify/',
      'specs/',
      'test-results/',
      'playwright-report/',
      'blob-report/',
      // Gerado por `npm run db:types` a partir do banco: não se edita à mão, então não se "corrige".
      'src/data/supabase/database.types.ts',
    ],
  },

  // Regras base para todo o código TypeScript
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'no-restricted-imports': ['error', { patterns: [supabaseRestriction] }],
    },
  },

  // Componentes React: regras de hooks e de recarregamento rápido do Vite
  {
    files: ['src/**/*.tsx'],
    plugins: {
      'react-hooks': reactHooks,
    },
    extends: [reactRefresh.configs.vite],
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
    },
  },

  // Exceção: o adaptador Supabase é o ÚNICO lugar do app autorizado a importar o Supabase.
  // Também liberados: os testes desse adaptador e os testes de integração (falam com o banco real).
  {
    files: [
      'src/data/supabase/**/*.{ts,tsx}',
      'tests/unit/data/supabase/**/*.ts',
      'tests/integration/**/*.ts',
    ],
    rules: {
      'no-restricted-imports': 'off',
    },
  },

  // Domínio puro: sem React, sem Supabase, sem dependências de app/dados
  {
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            supabaseRestriction,
            {
              group: [
                'react',
                'react-dom',
                'react/*',
                'react-dom/*',
                'react-router',
                'react-router/*',
                '@tanstack/*',
              ],
              message:
                'src/domain/ é TypeScript puro: não importe React nem bibliotecas de UI/dados.',
            },
            {
              group: ['@/app', '@/app/*', '@/data', '@/data/*', '**/app/*', '**/data/*'],
              message:
                'src/domain/ não pode depender de src/app/ nem de src/data/ (a dependência é no sentido inverso).',
            },
          ],
        },
      ],
    },
  },

  // Arquivos de configuração em JavaScript: sem checagem de tipos
  {
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: { ...globals.node } },
  },

  // Edge Functions: rodam no Deno (servidor do Supabase), fora do projeto TypeScript do app.
  // Sem as regras que dependem do tsconfig do app; as regras básicas continuam valendo.
  {
    files: ['supabase/functions/**/*.ts'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: { Deno: 'readonly' } },
  },

  // Desliga regras de estilo que conflitam com o Prettier (precisa ser o último)
  prettier,
);
