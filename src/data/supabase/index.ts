// Montagem das portas implementadas com o Supabase (T015).
//
// Cada história de usuário troca um marcador `notImplemented(...)` pela implementação real:
//   auth → T044 (feita) · groups → T053, T121 (feitas) · invites → T062, T079 · membership → T067, T078, T085
//   account → T091 · modalityConfig → T102 · deletion → T109
import type {
  AccountPort,
  DataPorts,
  DeletionPort,
  InvitePort,
  MembershipPort,
  ModalityConfigPort,
} from '@/data/ports';
import { createSupabaseAuth } from './auth';
import { getSupabaseClient } from './client';
import { createSupabaseGroups } from './groups';

/**
 * Cada adaptador recebe `getSupabaseClient` (a função, não o cliente): o cliente só é criado no
 * primeiro uso. Assim, montar as portas não exige as variáveis de ambiente do Supabase.
 */
export function createSupabasePorts(): DataPorts {
  return {
    auth: createSupabaseAuth(getSupabaseClient),
    account: notImplemented<AccountPort>('AccountPort', 'T091'),
    groups: createSupabaseGroups(getSupabaseClient),
    membership: notImplemented<MembershipPort>('MembershipPort', 'T067, T078, T085'),
    invites: notImplemented<InvitePort>('InvitePort', 'T062, T079'),
    modalityConfig: notImplemented<ModalityConfigPort>('ModalityConfigPort', 'T102'),
    deletion: notImplemented<DeletionPort>('DeletionPort', 'T109'),
  };
}

/**
 * Marcador temporário de uma porta: qualquer método chamado lança um erro de DESENVOLVIMENTO que
 * diz qual porta, qual método e qual tarefa vai implementá-lo. Some quando a porta for implementada.
 *
 * Usa um Proxy: um objeto que "inventa" cada propriedade no momento em que ela é lida, assim não é
 * preciso listar os métodos de cada porta aqui.
 */
function notImplemented<T extends object>(portName: string, task: string): T {
  return new Proxy({} as T, {
    get(_target, property) {
      // `then` e símbolos ficam indefinidos: senão o `await` trataria o marcador como uma Promise.
      if (typeof property !== 'string' || property === 'then') return undefined;
      return () => {
        throw new Error(`${portName}.${property} ainda não implementado (${task}).`);
      };
    },
  });
}
