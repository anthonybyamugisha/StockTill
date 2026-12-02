import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './features/auth/AuthContext';
import { syncPendingSales } from './features/pos/offline/saleSync';
import { registerServiceWorker } from './shared/pwa/registerServiceWorker';
import { captureInstallPrompt } from './shared/pwa/useInstallPrompt';
import './index.css';

// Chrome fires `beforeinstallprompt` only once; attach the listener before React
// mounts so the event is never missed while the session is being restored.
captureInstallPrompt();
registerServiceWorker();
void syncPendingSales();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
