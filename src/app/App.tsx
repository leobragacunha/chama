// Raiz do app (T037): provedores + roteador.
//
//   QueryClientProvider  cache dos dados vindos do servidor (TanStack Query; hooks em src/app/hooks)
//   SessionContext       estado da sessão lido por RequireSession e pelas páginas
//   RouterProvider       rotas de src/app/routes
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router/dom';
import { createAppRouter } from '@/app/routes';
import { SessionContext, type SessionState } from '@/app/session/context';

const queryClient = new QueryClient();
const router = createAppRouter();

// PROVISÓRIO até a T044: ainda não existe login (a AuthPort é um marcador que lança erro), então o
// app se considera "deslogado" e as rotas protegidas mandam para /entrar. O hook de sessão já existe
// (src/app/hooks/useSession.ts, T038); a T044, ao implementar a AuthPort, troca esta constante por
// `useSession(getDataPorts().auth)` dentro de App.
const sessionState: SessionState = { status: 'signed_out' };

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionContext value={sessionState}>
        <RouterProvider router={router} />
      </SessionContext>
    </QueryClientProvider>
  );
}
