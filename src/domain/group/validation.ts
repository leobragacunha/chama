// Validação da criação de grupo (T051). Testes: tests/unit/domain/group/validation.test.ts (T049).
// Referências: FR-007, FR-008, data-model (groups).
//
// As regras espelham o banco (supabase/migrations/0003_groups.sql):
//   groups_name_length         char_length(btrim(name)) between 1 and 60
//   groups_description_length  description is null or char_length(description) <= 280
// Assim o formulário avisa ANTES, no campo certo, e os dados que seguem para GroupPort.createGroup
// já estão no formato que o banco guarda. O banco continua sendo a defesa final.
//
// A modalidade só precisa ter sido escolhida: se ela existe e está disponível quem decide é o
// servidor (create_group recusa com VALIDATION_FAILED / modalityId / unavailable — T050, T052).
//
// Os motivos são códigos (a interface traduz para pt-BR), um por campo. Todos os campos são
// conferidos de uma vez, para o formulário mostrar todos os erros juntos.
import type { ValidationIssue } from '@/domain/errors';

// Limites espelhados de 0003_groups.sql.
const NAME_MAX_LENGTH = 60; // groups_name_length
const DESCRIPTION_MAX_LENGTH = 280; // groups_description_length

type CreateGroupReason = 'required' | 'too_long';

/** O que a pessoa digitou no formulário de criação de grupo. */
export interface CreateGroupForm {
  name: string;
  description?: string;
  modalityId: string;
}

/** Dados normalizados, prontos para GroupPort.createGroup. */
export interface CreateGroupData {
  name: string;
  /** Ausente quando a pessoa não escreveu descrição (vazia ou só espaços). */
  description?: string;
  modalityId: string;
}

export type CreateGroupValidation =
  { success: true; data: CreateGroupData } | { success: false; issues: ValidationIssue[] };

/**
 * Normaliza e valida a criação de grupo.
 *   - nome: espaços das pontas removidos (o tamanho é contado depois, como o btrim do banco);
 *   - descrição: espaços das pontas removidos, quebras de linha do meio mantidas; vazia = sem descrição;
 *   - modalidade: só precisa ter sido escolhida.
 */
export function validateCreateGroup(form: CreateGroupForm): CreateGroupValidation {
  const name = form.name.trim();
  const description = normalizeDescription(form.description);
  const modalityId = form.modalityId.trim();

  const issues: ValidationIssue[] = [];
  const report = (field: keyof CreateGroupForm, reason: CreateGroupReason | null) => {
    if (reason) issues.push({ field, reason });
  };
  report('name', nameProblem(name));
  if (description !== undefined) report('description', descriptionProblem(description));
  report('modalityId', modalityId === '' ? 'required' : null);

  if (issues.length > 0) return { success: false, issues };
  return {
    success: true,
    data: description === undefined ? { name, modalityId } : { name, description, modalityId },
  };
}

/** Edição do grupo (T121): campo ausente = não muda; descrição null = remover. */
export interface UpdateGroupPatch {
  name?: string;
  description?: string | null;
}

export type UpdateGroupValidation =
  { success: true; data: UpdateGroupPatch } | { success: false; issues: ValidationIssue[] };

/**
 * Normaliza e valida a edição do grupo, com as mesmas regras da criação. Os dados devolvidos têm
 * SÓ os campos enviados:
 *   - nome: espaços das pontas removidos;
 *   - descrição: espaços das pontas removidos; vazia ou só espaços = null (remover).
 */
export function validateUpdateGroup(patch: UpdateGroupPatch): UpdateGroupValidation {
  const data: UpdateGroupPatch = {};
  const issues: ValidationIssue[] = [];

  if (patch.name !== undefined) {
    data.name = patch.name.trim();
    const problem = nameProblem(data.name);
    if (problem) issues.push({ field: 'name', reason: problem });
  }

  if (patch.description !== undefined) {
    data.description = normalizeDescription(patch.description ?? undefined) ?? null;
    const problem = data.description === null ? null : descriptionProblem(data.description);
    if (problem) issues.push({ field: 'description', reason: problem });
  }

  if (issues.length > 0) return { success: false, issues };
  return { success: true, data };
}

// ---------------------------------------------------------------------------------------------
// Regras de cada campo (recebem o valor JÁ normalizado; devolvem o motivo ou null)
// ---------------------------------------------------------------------------------------------

function nameProblem(name: string): CreateGroupReason | null {
  if (name === '') return 'required';
  if (characterCount(name) > NAME_MAX_LENGTH) return 'too_long';
  return null;
}

/** Descrição vazia ou só com espaços vale como "sem descrição". */
function normalizeDescription(raw: string | undefined): string | undefined {
  const description = raw?.trim();
  return description ? description : undefined;
}

function descriptionProblem(description: string): CreateGroupReason | null {
  return characterCount(description) > DESCRIPTION_MAX_LENGTH ? 'too_long' : null;
}

/**
 * Conta caracteres como o `char_length` do Postgres (pontos de código), e não como o `.length` do
 * JavaScript (unidades UTF-16): '🥅'.length é 2, mas é 1 caractere para o banco.
 * Mesma regra de src/domain/account/validation.ts.
 */
function characterCount(text: string): number {
  return [...text].length;
}
