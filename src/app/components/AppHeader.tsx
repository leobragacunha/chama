// Cabeçalho da área logada (T048): logo + botão "Sair". O seletor de grupo (T096) entra aqui depois.
//
// "Sair" encerra a sessão só deste aparelho (AuthPort.signOut, scope 'local'). Não é preciso
// navegar: a loja de sessão muda para `signed_out` e o RequireSession, que envolve todas as páginas
// logadas, manda a pessoa para /entrar.
//
// Sem rede também funciona: com scope 'local', o supabase-js apaga a sessão do aparelho ANTES de
// avisar o servidor (GoTrueClient._signOut). Sem conexão, só o aviso ao servidor falha — o token de
// renovação continua válido lá até expirar —, mas a pessoa sai deste aparelho do mesmo jeito.
// Por isso não há mensagem de erro aqui: o cabeçalho some junto com a sessão.
// Testado no E2E "sair sem conexão também sai deste aparelho" (tests/e2e/account-auth.spec.ts).
import { Button } from '@/components/ui/button';
import { Logo } from '@/app/components/Logo';
import { useSignOut } from '@/app/hooks/useAuthActions';
import { headerTexts } from '@/app/strings/pt-BR';

export function AppHeader() {
  const signOut = useSignOut();

  return (
    <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3">
      <Logo className="h-8" />
      <Button
        variant="ghost"
        size="sm"
        disabled={signOut.isPending}
        onClick={() => signOut.mutate()}
      >
        {headerTexts.signOut}
      </Button>
    </header>
  );
}
