// Campo de formulário completo (T046): rótulo + campo + dica + erro.
//
// Acessibilidade (o que leitores de tela anunciam — e o que o E2E confere):
//   - o rótulo é ligado ao campo (htmlFor/id);
//   - dica e erro são a "descrição" do campo (aria-describedby): ao focar, a pessoa ouve o erro;
//   - com erro, o campo fica marcado como inválido (aria-invalid).
// Funciona com o `register` do React Hook Form: as props (name, onChange, ref…) seguem para o <input>.
import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface TextFieldProps extends React.ComponentProps<'input'> {
  label: string;
  /** Texto de apoio abaixo do campo. */
  hint?: string;
  /** Mensagem de erro (pt-BR) do campo. */
  error?: string | undefined;
}

export function TextField({ label, hint, error, id, ...inputProps }: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={inputId}>{label}</Label>
      <Input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        {...inputProps}
      />
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
