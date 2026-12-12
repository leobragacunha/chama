// `npm run supabase:up` — liga o Supabase local e GARANTE que as Edge Functions estejam no ar.
//
// Por que existe: depois que o Docker reinicia (ex.: o computador reiniciou), os contêineres do
// Supabase voltam sozinhos — menos o das Edge Functions, criado pela CLI com política de reinício
// "no". O app abre normalmente, mas o login (que passa pela função `login`) responde 503.
//
// Passos:
//   1. `supabase start` (se já estiver ligado, ele só avisa e segue);
//   2. liga o contêiner das Edge Functions se ele estiver parado;
//   3. PROVA que a função `login` responde: manda um corpo vazio, que ela recusa com 401 antes de
//      falar com o Auth (não gasta o limite de tentativas de login).
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const LOGIN_URL = 'http://127.0.0.1:54321/functions/v1/login';
const projectId = /"project_id":\s*"([^"]+)"/.exec(
  readFileSync('supabase/config.jsonc', 'utf8'),
)?.[1];
if (!projectId) fail('não encontrei "project_id" em supabase/config.jsonc.');
const edgeContainer = `supabase_edge_runtime_${projectId}`;

// 1. Supabase
step('Ligando o Supabase local (supabase start)…');
const started = spawnSync('npx supabase start', { stdio: 'inherit', shell: true });
if (started.status !== 0) fail('`supabase start` falhou. O Docker Desktop está aberto?');

// 2. Contêiner das Edge Functions
const inspect = spawnSync('docker', ['inspect', '-f', '{{.State.Running}}', edgeContainer], {
  encoding: 'utf8',
});
if (inspect.status !== 0) {
  fail(
    `o contêiner ${edgeContainer} não existe. Ele só é criado se já houver uma função em ` +
      'supabase/functions quando o Supabase liga: rode `npx supabase stop` e depois este comando de novo.',
  );
}
if (inspect.stdout.trim() !== 'true') {
  step(`Ligando as Edge Functions (${edgeContainer}), que estavam paradas…`);
  const restarted = spawnSync('docker', ['start', edgeContainer], { stdio: 'inherit' });
  if (restarted.status !== 0) fail(`não consegui ligar ${edgeContainer}.`);
}

// 3. Prova de que a função responde (o contêiner pode levar alguns segundos para atender)
step('Conferindo a função login…');
let lastAnswer = 'sem resposta';
for (let attempt = 1; attempt <= 15; attempt++) {
  try {
    const response = await fetch(LOGIN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (response.status === 401) {
      step('Pronto: Supabase local e Edge Functions no ar.');
      process.exit(0);
    }
    lastAnswer = `HTTP ${response.status}`;
  } catch (error) {
    lastAnswer = error instanceof Error ? error.message : String(error);
  }
  await new Promise((resolve) => setTimeout(resolve, 1000));
}
fail(`a função login não respondeu como esperado (última resposta: ${lastAnswer}).`);

function step(message) {
  console.log(`\n▶ ${message}`);
}

function fail(message) {
  console.error(`\n✖ supabase:up: ${message}`);
  process.exit(1);
}
