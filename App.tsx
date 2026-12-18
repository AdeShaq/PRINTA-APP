
import React, { useState, useEffect } from 'react';
import { AppRouter } from './router';
import { AuthProvider } from './hooks/useAuth';
import SplashScreen from './components/SplashScreen';
import { Toaster } from 'react-hot-toast';
import ErrorBoundary from './components/ErrorBoundary';

function App() {
  const [showSplash, setShowSplash] = useState(() => !/^#\/(p|privacy|terms|reset-password|verify-email)\b/.test(window.location.hash));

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
    <AuthProvider>
      <div className="min-h-screen bg-gray-50 font-sans antialiased">
        <Toaster
          position="top-right"
          toastOptions={{
            success: {
              style: {
                background: '#F0FDF4',
                color: '#166534',
              },
            },
            error: {
              style: {
                background: '#FEF2F2',
                color: '#B91C1C',
              },
            },
          }}
        />
        <AppRouter />
      </div>
    </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
