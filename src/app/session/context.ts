// Estado da sessão compartilhado pelo app (T037).
//
// Três estados, e não só "logado ou não": enquanto o app ainda não sabe se há sessão (abriu agora e
// está consultando), a rota protegida NÃO pode mandar para /entrar — mandaria quem está logado.
//
// Quem preenche o estado é o hook de sessão (T038, sobre AuthPort.onSessionChange). Quem lê é, por
// exemplo, RequireSession. As páginas nunca falam com o Supabase para saber da sessão.
import { createContext, useContext } from 'react';
import type { Session } from '@/data/ports';

export type SessionState =
  { status: 'loading' } | { status: 'signed_out' } | { status: 'signed_in'; session: Session };

/** `null` = nenhum provedor acima na árvore (erro de montagem do app). */
export const SessionContext = createContext<SessionState | null>(null);

export function useSessionState(): SessionState {
  const state = useContext(SessionContext);
  if (!state) {
    throw new Error('useSessionState precisa estar dentro de <SessionContext value={...}>.');
  }
  return state;
}
