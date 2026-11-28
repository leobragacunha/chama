import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './index.css';

// Shell mínimo da T002. As rotas reais e os provedores de sessão entram na T037.
const queryClient = new QueryClient();

const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <main className="flex min-h-dvh items-center justify-center p-6">
        <h1 className="text-4xl font-bold text-primary">Chama</h1>
      </main>
    ),
  },
]);

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Elemento #root não encontrado em index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
