// Página "Recuperar senha" (T048) — /recuperar-senha. Referências: US1, FR-005.
// Testes: E2E em tests/e2e/account-auth.spec.ts (recuperação completa; e-mail sem conta).
//
// "Sucesso aparente": depois de enviar, a tela diz SEMPRE "se houver uma conta, enviamos o link",
// exista ou não a conta (o adaptador também não revela — T044). Só uma falha de rede aparece como
// erro, porque aí nada foi enviado e a pessoa precisa tentar de novo.
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { AuthLayout } from '@/app/components/AuthLayout';
import { TextField } from '@/app/components/FormFields';
import { formFeedback } from '@/app/forms/form-feedback';
import { domainResolver, showFeedback } from '@/app/forms/react-hook-form';
import { useRequestPasswordReset } from '@/app/hooks/useAuthActions';
import { SIGN_IN_PATH } from '@/app/routes/redirect';
import { forgotPasswordTexts, pageTitles } from '@/app/strings/pt-BR';
import { validatePasswordResetRequest } from '@/domain/account/validation';

interface ForgotPasswordFields {
  email: string;
}
const FIELDS = ['email'] as const;
const resolver = domainResolver<ForgotPasswordFields>(validatePasswordResetRequest, FIELDS);

export function ForgotPasswordPage() {
  const requestReset = useRequestPasswordReset();
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFields>({ defaultValues: { email: '' }, resolver });

  const onSubmit = async ({ email }: ForgotPasswordFields) => {
    setFormError(null);
    try {
      await requestReset.mutateAsync(email);
      setSent(true);
    } catch (error) {
      const feedback = formFeedback(error, FIELDS);
      showFeedback(feedback, FIELDS, setError);
      setFormError(feedback.formError);
    }
  };

  const backToSignIn = (
    <Link
      to={SIGN_IN_PATH}
      className="text-center text-sm font-medium text-primary-text underline underline-offset-4"
    >
      {forgotPasswordTexts.backToSignIn}
    </Link>
  );

  if (sent) {
    return (
      <AuthLayout title={pageTitles.forgotPassword}>
        {/* role="status": leitores de tela anunciam a confirmação assim que ela aparece. */}
        <p role="status">{forgotPasswordTexts.sent}</p>
        {backToSignIn}
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={pageTitles.forgotPassword}>
      <p className="text-muted-foreground">{forgotPasswordTexts.intro}</p>
      <form
        noValidate
        onSubmit={(event) => void handleSubmit(onSubmit)(event)}
        className="flex flex-col gap-4"
      >
        <TextField
          label={forgotPasswordTexts.email}
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />

        {formError && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {formError}
          </p>
        )}

        <Button type="submit" disabled={isSubmitting} className="mt-2">
          {forgotPasswordTexts.submit}
        </Button>
      </form>
      {backToSignIn}
    </AuthLayout>
  );
}
