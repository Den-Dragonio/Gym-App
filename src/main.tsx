import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { SettingsProvider } from './contexts/SettingsContext.tsx';
import './i18n/config.ts';

import { AuthProvider } from './contexts/AuthContext.tsx';
import { WorkoutsProvider } from './contexts/WorkoutsContext.tsx';
import './utils/pwaInstall.ts';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL || '/';
    const swUrl = `${base.endsWith('/') ? base : `${base}/`}sw.js`;
    navigator.serviceWorker.register(swUrl).catch((err) => {
      console.warn('Service worker registration failed:', err);
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <WorkoutsProvider>
        <SettingsProvider>
          <App />
        </SettingsProvider>
      </WorkoutsProvider>
    </AuthProvider>
  </React.StrictMode>,
);
