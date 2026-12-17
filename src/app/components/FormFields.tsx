// Campos de formulário completos: rótulo + campo + dica + erro.
//   TextField      texto de uma linha (T046)
//   TextAreaField  texto longo (T055)
//   ComboboxField  lista de escolha com busca (combobox do shadcn/ui; T055)
//
// Acessibilidade (o que leitores de tela anunciam — e o que o E2E confere), num lugar só (FieldShell):
//   - rótulo ligado ao campo (htmlFor/id);
//   - dica e erro são a "descrição" do campo (aria-describedby): ao focar, a pessoa ouve o erro;
//   - com erro, o campo fica marcado como inválido (aria-invalid).
// TextField e TextAreaField funcionam com o `register` do React Hook Form (as props seguem para o
// campo); o ComboboxField é controlado e vai dentro de um <Controller>.
import { useId, useState, type ReactNode } from 'react';
import { CheckIcon, ChevronsUpDownIcon } from 'lucide-react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

interface FieldShellProps {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  id?: string | undefined;
  /** Desenha o campo, recebendo os atributos de acessibilidade que ele deve ter. */
  children: (control: {
    id: string;
    'aria-invalid': true | undefined;
    'aria-describedby': string | undefined;
  }) => ReactNode;
}

/** Rótulo + campo + dica + erro, com os ids que ligam uns aos outros. */
function FieldShell({ label, hint, error, id, children }: FieldShellProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = `${controlId}-hint`;
  const errorId = `${controlId}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={controlId}>{label}</Label>
      {children({
        id: controlId,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy || undefined,
      })}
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

interface TextFieldProps extends React.ComponentProps<'input'> {
  label: string;
  /** Texto de apoio abaixo do campo. */
  hint?: string;
  /** Mensagem de erro (pt-BR) do campo. */
  error?: string | undefined;
}

export function TextField({ label, hint, error, id, ...props }: TextFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} id={id}>
      {(control) => <Input {...control} {...props} />}
    </FieldShell>
  );
}

/** Mesmo visual do Input (src/components/ui/input.tsx). */
const CONTROL_CLASSES =
  'w-full rounded-md border border-input bg-card px-3 text-base text-foreground ' +
  'placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 ' +
  'focus-visible:ring-ring disabled:opacity-60 aria-invalid:border-destructive';

interface TextAreaFieldProps extends React.ComponentProps<'textarea'> {
  label: string;
  hint?: string;
  error?: string | undefined;
}

export function TextAreaField({ label, hint, error, id, className, ...props }: TextAreaFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} id={id}>
      {(control) => (
        <textarea
          rows={3}
          className={cn(CONTROL_CLASSES, 'py-2', className)}
          {...control}
          {...props}
        />
      )}
    </FieldShell>
  );
}

export interface ComboboxOption {
  value: string;
  label: string;
}

interface ComboboxFieldProps {
  label: string;
  hint?: string;
  error?: string | undefined;
  id?: string;
  options: readonly ComboboxOption[];
  /** Valor escolhido ('' = nenhum). */
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  /** Texto do gatilho quando nada foi escolhido. */
  placeholder: string;
  searchPlaceholder: string;
  /** Mostrado quando a busca não encontra nenhuma opção. */
  emptyText: string;
  /** Para o React Hook Form levar o foco ao campo quando há erro. */
  ref?: React.Ref<HTMLButtonElement>;
}

/**
 * Lista de escolha com busca (combobox do shadcn/ui: Popover + Command). Controlado: com o React
 * Hook Form, use dentro de um <Controller> (value/onChange/onBlur/ref vêm do `field`).
 *
 * O gatilho é um botão com role="combobox" ligado ao rótulo: o leitor de tela anuncia "Modalidade,
 * caixa de combinação, Futsal". Dentro da lista, setas sobem e descem, Enter escolhe, Esc fecha.
 */
export function ComboboxField({
  label,
  hint,
  error,
  id,
  options,
  value,
  onChange,
  onBlur,
  disabled,
  placeholder,
  searchPlaceholder,
  emptyText,
  ref,
}: ComboboxFieldProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <FieldShell label={label} hint={hint} error={error} id={id}>
      {(control) => (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              role="combobox"
              ref={ref}
              disabled={disabled}
              onBlur={onBlur}
              className={cn(
                CONTROL_CLASSES,
                'flex h-12 items-center justify-between gap-2 text-left',
              )}
              {...control}
            >
              <span className={cn('truncate', !selected && 'text-muted-foreground')}>
                {selected?.label ?? placeholder}
              </span>
              <ChevronsUpDownIcon className="size-4 shrink-0 opacity-50" aria-hidden />
            </button>
          </PopoverTrigger>
          {/* Mesma largura do gatilho (variável que o Radix define). */}
          <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
            <Command>
              <CommandInput placeholder={searchPlaceholder} />
              <CommandList>
                <CommandEmpty>{emptyText}</CommandEmpty>
                <CommandGroup>
                  {options.map((option) => (
                    <CommandItem
                      key={option.value}
                      value={option.label}
                      onSelect={() => {
                        onChange(option.value);
                        setOpen(false);
                      }}
                    >
                      {option.label}
                      <CheckIcon
                        aria-hidden
                        className={cn(
                          'ml-auto size-4',
                          option.value === value ? 'opacity-100' : 'opacity-0',
                        )}
                      />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      )}
    </FieldShell>
  );
}
