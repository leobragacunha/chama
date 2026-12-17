// Hook de sessão (T038): estado da sessão (`loading` | `signed_out` | `signed_in`) vindo da AuthPort.
//
// Toda a lógica está na loja (src/app/session/store.ts, com testes de unidade); este hook só a liga
// ao React. useSyncExternalStore é a forma oficial do React de ler uma fonte EXTERNA que muda
// sozinha: ele se inscreve na loja ao montar, cancela ao desmontar e redesenha a cada mudança.
//
// Uso (na raiz do app, uma única vez; o resto do app lê pelo SessionContext / useSessionState):
//   const sessionState = useSession(getDataPorts().auth);
//   <SessionContext value={sessionState}>…</SessionContext>
//
// A ligação no App.tsx entra com a T044: antes disso a AuthPort é um marcador que lança erro em
// qualquer chamada, e ligar o hook derrubaria o app.
import { useState, useSyncExternalStore } from 'react';
import type { AuthPort } from '@/data/ports';
import type { SessionState } from '@/app/session/context';
import { createSessionStore } from '@/app/session/store';

/** `auth` é lido só na primeira renderização: a loja é criada uma vez e reaproveitada. */
export function useSession(auth: AuthPort): SessionState {
  const [store] = useState(() => createSessionStore(auth));
  return useSyncExternalStore(store.subscribe, store.getState);
}
