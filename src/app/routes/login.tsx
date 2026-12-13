// Página de login (T047) — /entrar. Referências: US1, FR-003, FR-004, contracts/routes-and-functions.md.
// Testes: E2E em tests/e2e/account-auth.spec.ts (T041 + volta ao destino); validação em
// tests/unit/domain/account/sign-in-validation.test.ts.
//
// Um único campo "e-mail ou nome de usuário": quem descobre qual dos dois é a função `login`, no
// servidor (T043). Credencial recusada → mensagem GERAL e genérica (FR-004), nunca no campo: dizer
// "senha errada" já confirmaria que a conta existe.
//
// Como no cadastro, a página leva ao destino quando a SESSÃO vira `signed_in`. O destino vem de
// ?redirect= (posto pelo RequireSession ao barrar uma página logada) e passa por safeRedirectTarget,
// que só aceita caminhos internos do app (contra redirecionamento aberto).
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { AuthLayout } from '@/app/components/AuthLayout';
import { TextField } from '@/app/components/FormFields';
import { formFeedback } from '@/app/forms/form-feedback';
import { domainResolver, showFeedback } from '@/app/forms/react-hook-form';
import { useSignIn } from '@/app/hooks/useAuthActions';
import { pathKeepingRedirect, REDIRECT_PARAM, safeRedirectTarget } from '@/app/routes/redirect';
import { useSessionState } from '@/app/session/context';
import { pageTitles, signInTexts } from '@/app/strings/pt-BR';
import { validateSignIn, type SignInForm } from '@/domain/account/validation';

const FIELDS = ['identifier', 'password'] as const;
const signInResolver = domainResolver<SignInForm>(validateSignIn, FIELDS);

export function SignInPage() {
  const session = useSessionState();
  const [searchParams] = useSearchParams();
  const redirectParam = searchParams.get(REDIRECT_PARAM);

  const signIn = useSignIn();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignInForm>({
    defaultValues: { identifier: '', password: '' },
    resolver: signInResolver,
  });

  if (session.status === 'signed_in') {
    return <Navigate to={safeRedirectTarget(redirectParam)} replace />;
  }

  const onSubmit = async (values: SignInForm) => {
    setFormError(null);
    try {
      await signIn.mutateAsync(values);
    } catch (error) {
      const feedback = formFeedback(error, FIELDS);
      showFeedback(feedback, FIELDS, setError);
      setFormError(feedback.formError);
    }
  };

  return (
    <AuthLayout title={pageTitles.signIn}>
      {/* noValidate: as mensagens são as nossas, em pt-BR, e não as do navegador. */}
      <form
        noValidate
        onSubmit={(event) => void handleSubmit(onSubmit)(event)}
        className="flex flex-col gap-4"
      >
        <TextField
          label={signInTexts.identifier}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          error={errors.identifier?.message}
          {...register('identifier')}
        />
        <TextField
          label={signInTexts.password}
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />

        <Link
          to="/recuperar-senha"
          className="self-end text-sm font-medium text-primary-text underline underline-offset-4"
        >
          {signInTexts.forgotPassword}
        </Link>

        {formError && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {formError}
          </p>
        )}

        <Button type="submit" disabled={isSubmitting} className="mt-2">
          {signInTexts.submit}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {signInTexts.noAccount}{' '}
        <Link
          to={pathKeepingRedirect('/cadastro', redirectParam)}
          className="font-medium text-primary-text underline underline-offset-4"
        >
          {signInTexts.signUp}
        </Link>
      </p>
    </AuthLayout>
  );
}
