// Endereços das páginas de grupo (contracts/routes-and-functions.md), num lugar só: quem cria um
// link usa estas funções em vez de montar o texto à mão.
import type { Id } from '@/data/ports';

export const MY_GROUPS_PATH = '/grupos';
export const NEW_GROUP_PATH = '/grupos/novo';

export function groupPath(groupId: Id): string {
  return `/grupos/${groupId}`;
}

/** Página do convite por link (US3), aberta também a quem não tem conta. */
export function invitePath(token: string): string {
  return `/convite/${token}`;
}

/** Seções dentro de um grupo (contracts/routes-and-functions.md). */
export const groupSectionPaths = {
  members: (groupId: Id) => `${groupPath(groupId)}/membros`,
  invites: (groupId: Id) => `${groupPath(groupId)}/convites`,
  modality: (groupId: Id) => `${groupPath(groupId)}/modalidade`,
  deletions: (groupId: Id) => `${groupPath(groupId)}/exclusoes`,
};
