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
import { isDomainError } from '@/domain/errors';

/** Quantas vezes uma busca que falhou por motivo passageiro (rede, servidor) é repetida. */
const MAX_QUERY_RETRIES = 3;

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Recusa prevista (DomainError: ex.: NOT_A_MEMBER) é uma regra, não uma falha passageira:
      // repetir não muda a resposta e só atrasaria a mensagem. Só o resto é repetido.
      retry: (failureCount, error) => !isDomainError(error) && failureCount < MAX_QUERY_RETRIES,
    },
  },
});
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
