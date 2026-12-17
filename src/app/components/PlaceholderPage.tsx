// Página provisória (T037): cada rota do contrato existe desde já, com seu título, e é substituída
// pela página real na tarefa da história correspondente.
import { Link } from 'react-router';
import { common } from '@/app/strings/pt-BR';

interface PlaceholderPageProps {
  title: string;
  /** Texto abaixo do título. Padrão: "Esta página ainda está em construção." */
  description?: string;
}

export function PlaceholderPage({
  title,
  description = common.underConstruction,
}: PlaceholderPageProps) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="text-muted-foreground">{description}</p>
      <Link to="/" className="font-medium text-primary underline underline-offset-4">
        {common.backToStart}
      </Link>
    </main>
  );
}
