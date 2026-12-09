// Ações de conta para as telas (T046; login e senha entram na T047/T048).
//
// As telas não chamam a AuthPort direto (research R4): passam por estes hooks. `useMutation` (TanStack
// Query) cuida do "enviando…" e do erro; a sessão NÃO é guardada aqui — quem a acompanha é a loja de
// sessão (src/app/session/store.ts), avisada pela própria AuthPort.
import { useMutation } from '@tanstack/react-query';
import type { SignInForm, SignUpForm } from '@/domain/account/validation';
import { getDataPorts } from '@/data';

export function useSignUp() {
  return useMutation({
    mutationFn: (form: SignUpForm) => getDataPorts().auth.signUp(form),
  });
}

export function useSignIn() {
  return useMutation({
    mutationFn: (form: SignInForm) => getDataPorts().auth.signIn(form),
  });
}

export function useSignOut() {
  return useMutation({
    mutationFn: () => getDataPorts().auth.signOut(),
  });
}

/** Sempre "dá certo" para quem chama, exista ou não a conta (só falha de rede chega aqui). */
export function useRequestPasswordReset() {
  return useMutation({
    mutationFn: (email: string) => getDataPorts().auth.requestPasswordReset(email),
  });
}

export function useCompletePasswordReset() {
  return useMutation({
    mutationFn: (newPassword: string) => getDataPorts().auth.completePasswordReset(newPassword),
  });
}
