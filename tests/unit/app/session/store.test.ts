// T038 — Loja de sessão (src/app/session/store.ts): a lógica por trás do hook useSession.
//
// A loja traduz a AuthPort (currentSession + onSessionChange) nos três estados do app:
// loading → signed_in | signed_out. Os testes usam uma AuthPort FALSA, controlada pelo teste:
//   - `resolveCurrent` / `rejectCurrent` decidem quando e como currentSession() responde;
//   - `emit` simula um evento de onSessionChange (login, logout, renovação de sessão).
// Assim cada caso escolhe exatamente a ordem dos acontecimentos, sem banco e sem React.
import { describe, expect, it, vi } from 'vitest';
import type { AuthPort, Session } from '@/data/ports';
import { createSessionStore } from '@/app/session/store';

const ANA: Session = { userId: 'u-ana', email: 'ana@exemplo.com' };
const BIA: Session = { userId: 'u-bia', email: 'bia@exemplo.com' };

/** Deixa rodar as Promises pendentes (o `.then` da loja). */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function fakeAuth() {
  let resolveCurrent!: (s: Session | null) => void;
  let rejectCurrent!: (e: unknown) => void;
  let listener: ((s: Session | null) => void) | undefined;
  const unsubscribe = vi.fn(() => {
    listener = undefined;
  });

  const currentSession = vi.fn(
    () =>
      new Promise<Session | null>((resolve, reject) => {
        resolveCurrent = resolve;
        rejectCurrent = reject;
      }),
  );
  const onSessionChange = vi.fn((cb: (s: Session | null) => void) => {
    listener = cb;
    return unsubscribe;
  });

  const unused = () => {
    throw new Error('método não usado pela loja de sessão');
  };
  const auth: AuthPort = {
    signUp: unused,
    signIn: unused,
    signOut: unused,
    requestPasswordReset: unused,
    completePasswordReset: unused,
    currentSession,
    onSessionChange,
  };

  return {
    auth,
    currentSession,
    onSessionChange,
    unsubscribe,
    resolveCurrent: (s: Session | null) => resolveCurrent(s),
    rejectCurrent: (e: unknown) => rejectCurrent(e),
    emit: (s: Session | null) => listener?.(s),
  };
}

describe('estado inicial', () => {
  it('começa em "loading"', () => {
    const { auth } = fakeAuth();

    const store = createSessionStore(auth);

    expect(store.getState()).toEqual({ status: 'loading' });
  });

  it('não chama a AuthPort antes de alguém se inscrever', () => {
    const { auth, currentSession, onSessionChange } = fakeAuth();

    createSessionStore(auth).getState();

    expect(currentSession).not.toHaveBeenCalled();
    expect(onSessionChange).not.toHaveBeenCalled();
  });
});

describe('resposta de currentSession()', () => {
  it('com sessão, passa a "signed_in" com essa sessão', async () => {
    const fake = fakeAuth();
    const store = createSessionStore(fake.auth);
    store.subscribe(() => {});

    fake.resolveCurrent(ANA);
    await flush();

    expect(store.getState()).toEqual({ status: 'signed_in', session: ANA });
  });

  it('sem sessão (null), passa a "signed_out"', async () => {
    const fake = fakeAuth();
    const store = createSessionStore(fake.auth);
    store.subscribe(() => {});

    fake.resolveCurrent(null);
    await flush();

    expect(store.getState()).toEqual({ status: 'signed_out' });
  });

  it('com falha, passa a "signed_out" (não fica carregando para sempre)', async () => {
    const fake = fakeAuth();
    const store = createSessionStore(fake.auth);
    store.subscribe(() => {});

    fake.rejectCurrent(new Error('armazenamento corrompido'));
    await flush();

    expect(store.getState()).toEqual({ status: 'signed_out' });
  });
});

describe('eventos de onSessionChange', () => {
  it('login (evento com sessão) passa a "signed_in"', async () => {
    const fake = fakeAuth();
    const store = createSessionStore(fake.auth);
    store.subscribe(() => {});
    fake.resolveCurrent(null);
    await flush();

    fake.emit(ANA);

    expect(store.getState()).toEqual({ status: 'signed_in', session: ANA });
  });

  it('logout (evento null) passa a "signed_out"', async () => {
    const fake = fakeAuth();
    const store = createSessionStore(fake.auth);
    store.subscribe(() => {});
    fake.resolveCurrent(ANA);
    await flush();

    fake.emit(null);

    expect(store.getState()).toEqual({ status: 'signed_out' });
  });

  it('evento que chega antes de currentSession() vence a resposta atrasada', async () => {
    const fake = fakeAuth();
    const store = createSessionStore(fake.auth);
    store.subscribe(() => {});

    fake.emit(BIA); // ex.: login em outra aba enquanto a consulta inicial ainda não respondeu
    fake.resolveCurrent(null); // resposta antiga, de antes do login
    await flush();

    expect(store.getState()).toEqual({ status: 'signed_in', session: BIA });
  });
});

describe('aviso aos inscritos', () => {
  it('avisa o inscrito quando o estado muda', () => {
    const fake = fakeAuth();
    const store = createSessionStore(fake.auth);
    const listener = vi.fn();
    store.subscribe(listener);

    fake.emit(ANA);

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('não avisa quem cancelou a inscrição', () => {
    const fake = fakeAuth();
    const store = createSessionStore(fake.auth);
    const listener = vi.fn();
    const cancel = store.subscribe(listener);
    store.subscribe(() => {}); // outro inscrito mantém a loja conectada

    cancel();
    fake.emit(ANA);

    expect(listener).not.toHaveBeenCalled();
  });
});

describe('conexão com a AuthPort', () => {
  it('vários inscritos usam uma única inscrição em onSessionChange', () => {
    const fake = fakeAuth();
    const store = createSessionStore(fake.auth);

    store.subscribe(() => {});
    store.subscribe(() => {});

    expect(fake.onSessionChange).toHaveBeenCalledTimes(1);
  });

  it('quando o último inscrito sai, cancela a inscrição na AuthPort', () => {
    const fake = fakeAuth();
    const store = createSessionStore(fake.auth);
    const cancelA = store.subscribe(() => {});
    const cancelB = store.subscribe(() => {});

    cancelA();
    cancelB();

    expect(fake.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('resposta de currentSession() que chega depois de desconectar é ignorada', async () => {
    const fake = fakeAuth();
    const store = createSessionStore(fake.auth);
    const cancel = store.subscribe(() => {});

    cancel();
    fake.resolveCurrent(ANA);
    await flush();

    expect(store.getState()).toEqual({ status: 'loading' });
  });

  it('ao se reconectar, consulta a sessão de novo', () => {
    const fake = fakeAuth();
    const store = createSessionStore(fake.auth);
    store.subscribe(() => {})();

    store.subscribe(() => {});

    expect(fake.currentSession).toHaveBeenCalledTimes(2);
  });
});
