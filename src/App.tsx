import React from 'react';
import { AuthProvider } from './context/AuthContext';
import { NexusProvider } from './context/NexusContext';
import { CookieConsentBanner } from './components/common/CookieConsentBanner';
import { AppRouter } from './routes/AppRouter';

export default function App() {
  return (
    <AuthProvider>
      <NexusProvider>
        <AppRouter />
        <CookieConsentBanner />
      </NexusProvider>
    </AuthProvider>
  );
}
