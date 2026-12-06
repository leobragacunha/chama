// Loja de sessão (T038): traduz a AuthPort nos três estados do app (src/app/session/context.ts).
//
// Fica FORA do React de propósito: aqui está toda a lógica (e os testes de unidade), e o hook
// useSession (src/app/hooks/useSession.ts) só a liga ao React com useSyncExternalStore.
//
// Comportamento:
//   - Começa em `loading`.
//   - Conecta-se à AuthPort só quando aparece o primeiro inscrito, e desconecta quando sai o último
//     (é o formato que useSyncExternalStore espera; também evita chamar a porta só por importar).
//   - Ao conectar: passa a ouvir onSessionChange E pergunta currentSession(). Ouvimos primeiro para
//     não perder um evento que aconteça enquanto a pergunta está no ar.
//   - Se um evento chegar antes da resposta de currentSession(), a resposta é descartada: o evento é
//     mais recente (ex.: login feito em outra aba enquanto a consulta inicial ainda não voltou).
//   - Falha em currentSession() vira `signed_out`: a pessoa pode entrar de novo, em vez de ficar
//     presa em "Carregando…".
//   - Respostas que chegam depois de desconectar são ignoradas.
import type { AuthPort, Session } from '@/data/ports';
import type { SessionState } from '@/app/session/context';

// Propriedades com funções (e não métodos) porque o hook as passa SOLTAS ao React
// (`useSyncExternalStore(store.subscribe, store.getState)`): assim o tipo garante que não dependem
// de `this`.
export interface SessionStore {
  /** Estado atual. Devolve o MESMO objeto enquanto nada muda (exigência do useSyncExternalStore). */
  getState: () => SessionState;
  /** Inscreve um ouvinte de mudanças; devolve a função que cancela a inscrição. */
  subscribe: (listener: () => void) => () => void;
}

function toState(session: Session | null): SessionState {
  return session ? { status: 'signed_in', session } : { status: 'signed_out' };
}

export function createSessionStore(auth: AuthPort): SessionStore {
  let state: SessionState = { status: 'loading' };
  const listeners = new Set<() => void>();
  let disconnect: (() => void) | undefined;

  function setState(next: SessionState) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  function connect(): () => void {
    // `active`: esta conexão ainda vale. `heardEvent`: já chegou um evento, mais novo que a resposta.
    let active = true;
    let heardEvent = false;

    const unsubscribe = auth.onSessionChange((session) => {
      if (!active) return;
      heardEvent = true;
      setState(toState(session));
    });

    auth.currentSession().then(
      (session) => {
        if (active && !heardEvent) setState(toState(session));
      },
      () => {
        if (active && !heardEvent) setState({ status: 'signed_out' });
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      disconnect ??= connect();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && disconnect) {
          disconnect();
          disconnect = undefined;
        }
      };
    },
  };
}
