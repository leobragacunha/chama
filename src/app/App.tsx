// Raiz do app (T037): provedores + roteador.
//
//   QueryClientProvider  cache dos dados vindos do servidor (TanStack Query; hooks em src/app/hooks)
//   SessionContext       estado da sessão lido por RequireSession e pelas páginas
//   RouterProvider       rotas de src/app/routes
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router/dom';
import { useSession } from '@/app/hooks/useSession';
import { createAppRouter } from '@/app/routes';
import { SessionContext } from '@/app/session/context';
import { getDataPorts } from '@/data';

const queryClient = new QueryClient();
const router = createAppRouter();

export function App() {
  // Único ponto que ouve a sessão (T038/T044); o resto do app a lê pelo SessionContext.
  const sessionState = useSession(getDataPorts().auth);

  return (
    <QueryClientProvider client={queryClient}>
      <SessionContext value={sessionState}>
        <RouterProvider router={router} />
      </SessionContext>
    </QueryClientProvider>
  );
}
