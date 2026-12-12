import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

import { ErrorBoundary } from './components/ErrorBoundary';

// Fix #26 : appliquer la préférence de thème avant le premier rendu (pas de flash clair)
if (window.localStorage.getItem('hospi_theme') === 'dark') {
  document.documentElement.classList.add('dark');
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

// Fix #25 : service worker PWA (production uniquement — pas d'interférence en dev/test)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Installation PWA impossible (hébergement sans SW) : l'app fonctionne normalement.
    });
  });
}
