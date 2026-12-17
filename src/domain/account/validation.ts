// Validação do cadastro (T042). Testes: tests/unit/domain/account/validation.test.ts (T039).
// Referências: FR-001, FR-002, data-model (profiles), research R6, BL-007.
//
// As regras espelham o banco (supabase/migrations/0002_accounts_catalog.sql) e a normalização espelha
// o gatilho de cadastro (0007_profile_sync.sql). Assim o formulário avisa ANTES, no campo certo, e
// os dados que seguem para o cadastro já estão no formato que o banco guarda. O banco continua
// sendo a defesa final.
//
// Os motivos são códigos (a interface traduz para pt-BR), um por campo. Todos os campos são
// conferidos de uma vez, para o formulário mostrar todos os erros juntos.
import { z } from 'zod';
import type { ValidationIssue } from '@/domain/errors';

// Limites espelhados de 0002_accounts_catalog.sql.
const NAME_MAX_LENGTH = 80; // profiles_name_length
const USERNAME_MIN_LENGTH = 3; // profiles_username_format: ^[a-z0-9_.]{3,30}$
const USERNAME_MAX_LENGTH = 30;
// Sem "@": é o que permite ao login distinguir e-mail de nome de usuário (R6).
const USERNAME_CHARACTERS = /^[a-z0-9_.]+$/;

type SignUpReason = 'required' | 'too_short' | 'too_long' | 'invalid_format';

/** O que a pessoa digitou no formulário de cadastro. */
export interface SignUpForm {
  name: string;
  email: string;
  password: string;
  username?: string;
}

/** Dados normalizados, prontos para AuthPort.signUp. */
export interface SignUpData {
  name: string;
  email: string;
  password: string;
  /** Ausente quando a pessoa não escolheu nome de usuário. */
  username?: string;
}

export type SignUpValidation =
  { success: true; data: SignUpData } | { success: false; issues: ValidationIssue[] };

/**
 * Normaliza e valida o cadastro.
 *   - nome e e-mail: espaços das pontas removidos;
 *   - nome de usuário: espaços das pontas removidos e minúsculas; vazio = sem nome de usuário;
 *   - senha: intocada (espaços fazem parte dela) e sem regra própria de tamanho (BL-007).
 */
export function validateSignUp(form: SignUpForm): SignUpValidation {
  const name = form.name.trim();
  const email = form.email.trim();
  const username = normalizeUsername(form.username);
  const { password } = form;

  const issues: ValidationIssue[] = [];
  const report = (field: keyof SignUpForm, reason: SignUpReason | null) => {
    if (reason) issues.push({ field, reason });
  };
  report('name', nameProblem(name));
  report('email', emailProblem(email));
  report('password', password === '' ? 'required' : null);
  if (username !== undefined) report('username', usernameProblem(username));

  if (issues.length > 0) return { success: false, issues };
  return {
    success: true,
    data: username === undefined ? { name, email, password } : { name, email, password, username },
  };
}

/** O que a pessoa digitou no formulário de login (T047). */
export interface SignInForm {
  /** E-mail OU nome de usuário (FR-003): o servidor decide qual é. */
  identifier: string;
  password: string;
}

export type SignInValidation =
  { success: true; data: SignInForm } | { success: false; issues: ValidationIssue[] };

/**
 * Login: só confere que os campos foram preenchidos. O formato NÃO é conferido: quem diz se a
 * credencial vale é o servidor, sempre com a mesma resposta genérica (FR-004).
 *   - identificador: espaços das pontas removidos;
 *   - senha: intocada.
 */
export function validateSignIn(form: SignInForm): SignInValidation {
  const identifier = form.identifier.trim();
  const { password } = form;

  const issues: ValidationIssue[] = [];
  if (identifier === '') issues.push({ field: 'identifier', reason: 'required' });
  if (password === '') issues.push({ field: 'password', reason: 'required' });

  if (issues.length > 0) return { success: false, issues };
  return { success: true, data: { identifier, password } };
}

/** Pedir o link de recuperação de senha (T048): só o e-mail, com a mesma regra do cadastro. */
export function validatePasswordResetRequest(form: {
  email: string;
}): { success: true; data: { email: string } } | { success: false; issues: ValidationIssue[] } {
  const email = form.email.trim();
  const problem = emailProblem(email);
  if (problem) return { success: false, issues: [{ field: 'email', reason: problem }] };
  return { success: true, data: { email } };
}

/**
 * Nova senha (T048): só precisa estar preenchida — sem regra própria no MVP (BL-007); senha fraca
 * para o provedor volta do servidor como VALIDATION_FAILED (password, weak).
 */
export function validateNewPassword(form: {
  password: string;
}): { success: true; data: { password: string } } | { success: false; issues: ValidationIssue[] } {
  if (form.password === '') {
    return { success: false, issues: [{ field: 'password', reason: 'required' }] };
  }
  return { success: true, data: { password: form.password } };
}

// ---------------------------------------------------------------------------------------------
// Regras de cada campo (recebem o valor JÁ normalizado; devolvem o motivo ou null)
// ---------------------------------------------------------------------------------------------

function nameProblem(name: string): SignUpReason | null {
  if (name === '') return 'required';
  if (characterCount(name) > NAME_MAX_LENGTH) return 'too_long';
  return null;
}

const emailFormat = z.email();

function emailProblem(email: string): SignUpReason | null {
  if (email === '') return 'required';
  return emailFormat.safeParse(email).success ? null : 'invalid_format';
}

/** Nome de usuário vazio ou só com espaços vale como "não informado". */
function normalizeUsername(raw: string | undefined): string | undefined {
  const username = raw?.trim().toLowerCase();
  return username ? username : undefined;
}

function usernameProblem(username: string): SignUpReason | null {
  // Caracteres primeiro: em "jo@", dizer que "@" não é permitido ajuda mais que "muito curto".
  if (!USERNAME_CHARACTERS.test(username)) return 'invalid_format';
  if (username.length < USERNAME_MIN_LENGTH) return 'too_short';
  if (username.length > USERNAME_MAX_LENGTH) return 'too_long';
  return null;
}

/**
 * Conta caracteres como o `char_length` do Postgres (pontos de código), e não como o `.length` do
 * JavaScript (unidades UTF-16): '😀'.length é 2, mas é 1 caractere para o banco.
 * O nome de usuário não precisa disso: só aceita a–z, 0–9, "_" e ".", que valem 1 em ambos.
 */
function characterCount(text: string): number {
  return [...text].length;
}
