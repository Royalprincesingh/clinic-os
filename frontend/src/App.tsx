import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { Toaster } from '@/components/ui/toast';
import { ApiClientError } from '@/lib/api';
import { AppRoutes } from '@/routes';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      retry: (failureCount, error) => {
        if (error instanceof ApiClientError && [401, 403, 404].includes(error.statusCode)) {
          return false;
        }
        return failureCount < 1;
      },
      refetchOnWindowFocus: false
    },
    mutations: {
      retry: 0
    }
  }
});

export function App() {
  return (
    <ErrorBoundary fallbackTitle="Clinic OS encountered an application error">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppRoutes />
          <Toaster />
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
