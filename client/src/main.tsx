import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router } from './router';
import { useAuth } from './stores/auth';
import { AudioEngine } from './components/player/AudioEngine';
import { Toaster } from './components/Toaster';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false, retry: 1 } },
});

function App() {
  const { loading, init } = useAuth();
  useEffect(() => {
    void init();
  }, [init]);

  if (loading) {
    return <div className="grid h-dvh place-items-center" aria-busy="true" aria-label="Loading" />;
  }
  return (
    <>
      <AudioEngine />
      <RouterProvider router={router} />
      <Toaster />
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
