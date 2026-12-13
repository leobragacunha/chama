// Página de cadastro (T046) — /cadastro. Referências: US1, FR-001, FR-002, contracts/routes-and-functions.md.
// Testes: E2E em tests/e2e/account-auth.spec.ts (T041 + cenários de erro por campo);
// a tradução de erros em tests/unit/app/forms/form-feedback.test.ts.
//
// Dois momentos de validação, com a MESMA regra (validateSignUp, do domínio):
//   1. no navegador, antes de enviar: erros aparecem na hora, sem ida ao servidor;
//   2. no servidor: o que só ele sabe (e-mail/nome de usuário já usados, senha fraca) volta como
//      DomainError e aparece no campo certo (formFeedback).
//
// Depois do cadastro, a pessoa já está logada: a loja de sessão muda para `signed_in` e esta página
// a leva ao destino (?redirect=, ex.: o convite da US3; senão /grupos). Navegar pela MUDANÇA DE
// SESSÃO — e não logo após o envio — evita chegar a /grupos antes de a sessão estar valendo (o
// RequireSession mandaria de volta para /entrar).
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { AuthLayout } from '@/app/components/AuthLayout';
import { TextField } from '@/app/components/FormFields';
import { formFeedback } from '@/app/forms/form-feedback';
import { domainResolver, showFeedback } from '@/app/forms/react-hook-form';
import { useSignUp } from '@/app/hooks/useAuthActions';
import {
  pathKeepingRedirect,
  REDIRECT_PARAM,
  safeRedirectTarget,
  SIGN_IN_PATH,
} from '@/app/routes/redirect';
import { useSessionState } from '@/app/session/context';
import { pageTitles, signUpTexts } from '@/app/strings/pt-BR';
import { validateSignUp, type SignUpForm } from '@/domain/account/validation';

type SignUpFields = Required<SignUpForm>;
const FIELDS = ['name', 'email', 'password', 'username'] as const;

const signUpResolver = domainResolver<SignUpFields>(validateSignUp, FIELDS);

export function SignUpPage() {
  const session = useSessionState();
  const [searchParams] = useSearchParams();
  const redirectParam = searchParams.get(REDIRECT_PARAM);
  const destination = safeRedirectTarget(redirectParam);

  const signUp = useSignUp();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFields>({
    defaultValues: { name: '', email: '', password: '', username: '' },
    resolver: signUpResolver,
  });

  if (session.status === 'signed_in') return <Navigate to={destination} replace />;

  const onSubmit = async (values: SignUpFields) => {
    setFormError(null);
    try {
      await signUp.mutateAsync(values);
    } catch (error) {
      const feedback = formFeedback(error, FIELDS);
      showFeedback(feedback, FIELDS, setError);
      setFormError(feedback.formError);
    }
  };

  // Mantém o destino ao trocar para o login (ex.: quem veio de um convite).
  const signInPath = pathKeepingRedirect(SIGN_IN_PATH, redirectParam);

  return (
    <AuthLayout title={pageTitles.signUp}>
      {/* noValidate: as mensagens são as nossas, em pt-BR, e não as do navegador. */}
      <form
        noValidate
        onSubmit={(event) => void handleSubmit(onSubmit)(event)}
        className="flex flex-col gap-4"
      >
        <TextField
          label={signUpTexts.name}
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
        <TextField
          label={signUpTexts.email}
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label={signUpTexts.password}
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <TextField
          label={signUpTexts.username}
          hint={signUpTexts.usernameHint}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          error={errors.username?.message}
          {...register('username')}
        />

        {formError && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {formError}
          </p>
        )}

        <Button type="submit" disabled={isSubmitting} className="mt-2">
          {signUpTexts.submit}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {signUpTexts.haveAccount}{' '}
        <Link
          to={signInPath}
          className="font-medium text-primary-text underline underline-offset-4"
        >
          {signUpTexts.signIn}
        </Link>
      </p>
    </AuthLayout>
  );
}
