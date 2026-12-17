// `npm run check:dist` — falha se a chave SECRETA do Supabase estiver nos arquivos do build (T115).
//
// Por que existe: tudo que está em dist/ vai para o navegador de qualquer pessoa, e a chave secreta
// ignora as regras de acesso do banco (RLS). Roda na CI depois do build.
//
// O prefixo `sb_secret_` sozinho NÃO é problema: ele existe em todo build, na trava de
// src/data/supabase/client.ts e na biblioteca do Supabase. O problema é o prefixo seguido do valor.
//
// Uso: node scripts/check-dist-secrets.mjs [pasta]   (padrão: dist)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const FORBIDDEN = [
  { pattern: /sb_secret_[A-Za-z0-9_-]{10,}/, reason: 'contém uma chave secreta (sb_secret_…)' },
  { pattern: /SUPABASE_SECRET_KEY/, reason: 'contém o nome SUPABASE_SECRET_KEY' },
];

const dir = process.argv[2] ?? 'dist';
if (!existsSync(dir)) fail([`a pasta ${dir} não existe. Rode \`npm run build\` antes.`]);

const files = readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));
if (files.length === 0) fail([`nenhum arquivo em ${dir}: não há o que conferir.`]);

// As mensagens dizem o arquivo e o motivo, mas nunca o valor: os logs da CI podem ser públicos.
const problems = files.flatMap((file) => {
  const content = readFileSync(file, 'utf8');
  return FORBIDDEN.filter(({ pattern }) => pattern.test(content)).map(
    ({ reason }) => `${file}: ${reason}`,
  );
});
if (problems.length > 0) {
  fail([...problems, 'Não publique este build. Se a chave já foi exposta, troque-a no Supabase.']);
}

console.log(`✔ check:dist: ${files.length} arquivos conferidos, nenhuma chave secreta.`);

function fail(messages) {
  for (const message of messages) console.error(`✖ check:dist: ${message}`);
  process.exit(1);
}
