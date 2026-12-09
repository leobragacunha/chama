// Rótulo de campo (estilo shadcn/ui, T046). Um <label> nativo: ligado ao campo por `htmlFor`, é o
// que leitores de tela anunciam e o que os testes E2E usam para achar o campo (getByLabel).
import { cn } from '@/lib/utils';

export function Label({ className, ...props }: React.ComponentProps<'label'>) {
  return <label className={cn('text-sm font-medium text-foreground', className)} {...props} />;
}
