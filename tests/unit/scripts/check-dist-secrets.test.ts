// Testes de scripts/check-dist-secrets.mjs (T115): o passo da CI que impede a chave secreta do
// Supabase de chegar ao navegador.
//
// Cada teste roda o script de verdade (como a CI roda) numa pasta temporária própria e confere o
// código de saída: 0 = pode publicar; 1 = a CI falha. Nas recusas, confere também o motivo.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// Chave falsa, montada em partes para que nenhum detector de segredos a confunda com uma real.
const FAKE_KEY_VALUE = 'x'.repeat(31);
const FAKE_SECRET_KEY = 'sb_secret_' + FAKE_KEY_VALUE;

let distDir: string;

beforeEach(() => {
  distDir = mkdtempSync(join(tmpdir(), 'chama-dist-'));
  mkdirSync(join(distDir, 'assets'));
});

afterEach(() => {
  rmSync(distDir, { recursive: true, force: true });
});

function writeBundle(content: string) {
  writeFileSync(join(distDir, 'assets', 'index.js'), content);
}

function runCheck(dir: string) {
  return spawnSync(process.execPath, ['scripts/check-dist-secrets.mjs', dir], {
    encoding: 'utf8',
  });
}

describe('check-dist-secrets', () => {
  it('aceita o prefixo sozinho, que existe em todo build (trava do client.ts)', () => {
    writeBundle('if (key.startsWith("sb_secret_")) throw new Error("chave (sb_secret_...)")');

    expect(runCheck(distDir).status).toBe(0);
  });

  it('recusa uma chave secreta completa', () => {
    writeBundle(`const key = "${FAKE_SECRET_KEY}"`);

    const result = runCheck(distDir);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('index.js: contém uma chave secreta');
  });

  it('recusa o nome da variável da chave secreta', () => {
    writeBundle('const key = env.SUPABASE_SECRET_KEY');

    const result = runCheck(distDir);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('index.js: contém o nome SUPABASE_SECRET_KEY');
  });

  it('não repete o valor da chave na mensagem (os logs da CI podem ser públicos)', () => {
    writeBundle(`const key = "${FAKE_SECRET_KEY}"`);

    const result = runCheck(distDir);

    expect(result.stdout + result.stderr).not.toContain(FAKE_KEY_VALUE);
  });

  it('recusa uma pasta sem arquivos, para não aprovar sem ter conferido nada', () => {
    const result = runCheck(distDir);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('nenhum arquivo');
  });

  it('recusa uma pasta que não existe', () => {
    const result = runCheck(join(distDir, 'nao-existe'));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('não existe');
  });
});
