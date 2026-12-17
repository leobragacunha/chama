// Rota protegida (T037): só deixa passar quem está logado.
//
//   carregando → mostra "Carregando…" (ainda não dá para saber; redirecionar agora expulsaria quem
//                está logado)
//   deslogado  → vai para /entrar?redirect=<onde a pessoa estava> (ver routes/redirect.ts)
//   logado     → mostra a página pedida (<Outlet />)
//
// Proteção de INTERFACE apenas: quem garante que dados de um grupo só chegam a membros é o RLS no
// banco. Esta rota só evita mostrar uma tela que não faria sentido para quem não entrou.
import { Navigate, Outlet, useLocation } from 'react-router';
import { AppHeader } from '@/app/components/AppHeader';
import { signInPathFor } from '@/app/routes/redirect';
import { useSessionState } from '@/app/session/context';
import { common } from '@/app/strings/pt-BR';

export function RequireSession() {
  const session = useSessionState();
  const location = useLocation();

  if (session.status === 'loading') {
    return (
      <p role="status" className="p-6 text-muted-foreground">
        {common.loading}
      </p>
    );
  }

  if (session.status === 'signed_out') {
    // replace: o botão "voltar" não deve retornar para a página protegida e cair aqui de novo.
    return <Navigate to={signInPathFor(location)} replace />;
  }

  // Toda página logada ganha o cabeçalho (com o "Sair", T048).
  return (
    <>
      <AppHeader />
      <Outlet />
    </>
  );
}
