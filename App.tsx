
import React, { useState, useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import { AppRouter } from './router';
import { AuthProvider } from './hooks/useAuth';
import { ThemeProvider } from './hooks/useTheme';
import { NotificationProvider } from './contexts/NotificationContext';
import SplashScreen from './components/SplashScreen';
import ErrorBoundary from './components/ErrorBoundary';

function App() {
  // Skip the splash on deep links (QR scans, payments, legal pages) so they open immediately.
  const [showSplash, setShowSplash] = useState(() => !/^\/(p|payment|privacy|terms|reset-password|code)\b/.test(window.location.pathname));

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  if (showSplash) {
    return <SplashScreen />;
  }

  return (
    <ErrorBoundary>
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          <Toaster
            position="top-center"
            toastOptions={{
              duration: 2000,
              success: {
                style: {
                  background: '#F0FDF4',
                  color: '#166534',
                },
              },
              error: {
                style: {
                  background: '#FEF2F2',
                  color: '#991B1B',
                },
              },
            }}
          />
          <div className="min-h-screen font-sans antialiased bg-background dark:bg-slate-900">
            <AppRouter />
          </div>
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
