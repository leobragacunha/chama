// Moldura das telas de conta (cadastro, login, recuperar e redefinir senha — T046 a T048):
// coluna estreita, centrada, pensada primeiro para o celular.
import { Logo } from '@/app/components/Logo';

interface AuthLayoutProps {
  title: string;
  children: React.ReactNode;
}

export function AuthLayout({ title, children }: AuthLayoutProps) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 py-10">
      <Logo className="h-10" />
      <h1 className="text-3xl font-bold">{title}</h1>
      {children}
    </main>
  );
}
