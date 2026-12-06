import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { SettingsProvider } from './contexts/SettingsContext.tsx';
import './i18n/config.ts';

import { AuthProvider } from './contexts/AuthContext.tsx';
import { WorkoutsProvider } from './contexts/WorkoutsContext.tsx';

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
