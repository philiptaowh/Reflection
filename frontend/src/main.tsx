import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './i18n';
import './styles/index.css';
import { router } from './router';
import ErrorBoundary from './components/ErrorBoundary';
import { reportClientError } from './api/client';

window.addEventListener('error', (event) => {
  void reportClientError({ kind: 'runtime', message: event.message || 'Unhandled runtime error', stack: event.error?.stack });
});
window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  void reportClientError({
    kind: 'promise',
    message: reason instanceof Error ? reason.message : String(reason).slice(0, 500),
    stack: reason instanceof Error ? reason.stack : undefined,
  });
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
