// Página "Nova senha" (T048) — /redefinir-senha, aberta pelo link do e-mail. Referências: US1, FR-005.
// Testes: E2E em tests/e2e/account-auth.spec.ts (recuperação completa; link inválido).
//
// Como funciona: o link do e-mail passa pelo Auth, que devolve a pessoa para cá com a prova de
// identidade no endereço. O cliente do Supabase lê essa prova ao iniciar e CRIA UMA SESSÃO — por
// isso esta página olha o estado da sessão:
//   carregando → o cliente ainda está lendo o link;
//   sem sessão → link inválido, vencido ou já usado: oferece pedir outro;
//   com sessão → formulário da nova senha; depois de salvar, a pessoa já está logada e vai para
//                /grupos.
// Quem já está logado e abre esta página também vê o formulário (troca a própria senha): aceitável
// no MVP, porque a sessão já prova a identidade.
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { AuthLayout } from '@/app/components/AuthLayout';
import { TextField } from '@/app/components/FormFields';
import { formFeedback } from '@/app/forms/form-feedback';
import { domainResolver, showFeedback } from '@/app/forms/react-hook-form';
import { useCompletePasswordReset } from '@/app/hooks/useAuthActions';
import { DEFAULT_AFTER_SIGN_IN } from '@/app/routes/redirect';
import { useSessionState } from '@/app/session/context';
import { common, pageTitles, resetPasswordTexts } from '@/app/strings/pt-BR';
import { validateNewPassword } from '@/domain/account/validation';

interface ResetPasswordFields {
  password: string;
}
const FIELDS = ['password'] as const;
const resolver = domainResolver<ResetPasswordFields>(validateNewPassword, FIELDS);

export function ResetPasswordPage() {
  const session = useSessionState();
  const navigate = useNavigate();
  const completeReset = useCompletePasswordReset();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFields>({ defaultValues: { password: '' }, resolver });

  if (session.status === 'loading') {
    return (
      <AuthLayout title={pageTitles.resetPassword}>
        <p role="status" className="text-muted-foreground">
          {common.loading}
        </p>
      </AuthLayout>
    );
  }

  if (session.status === 'signed_out') {
    return (
      <AuthLayout title={pageTitles.resetPassword}>
        <p role="alert">{resetPasswordTexts.invalidLink}</p>
        <Link
          to="/recuperar-senha"
          className="text-center text-sm font-medium text-primary-text underline underline-offset-4"
        >
          {resetPasswordTexts.requestNewLink}
        </Link>
      </AuthLayout>
    );
  }

  const onSubmit = async ({ password }: ResetPasswordFields) => {
    setFormError(null);
    try {
      await completeReset.mutateAsync(password);
      // A sessão do link continua valendo: a pessoa segue logada.
      await navigate(DEFAULT_AFTER_SIGN_IN, { replace: true });
    } catch (error) {
      const feedback = formFeedback(error, FIELDS);
      showFeedback(feedback, FIELDS, setError);
      setFormError(feedback.formError);
    }
  };

  return (
    <AuthLayout title={pageTitles.resetPassword}>
      <form
        noValidate
        onSubmit={(event) => void handleSubmit(onSubmit)(event)}
        className="flex flex-col gap-4"
      >
        <TextField
          label={resetPasswordTexts.password}
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />

        {formError && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {formError}
          </p>
        )}

        <Button type="submit" disabled={isSubmitting} className="mt-2">
          {resetPasswordTexts.submit}
        </Button>
      </form>
    </AuthLayout>
  );
}
