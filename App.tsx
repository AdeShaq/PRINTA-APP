
import React, { useState, useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import { AppRouter } from './router';
import { AuthProvider } from './hooks/useAuth';
import { ThemeProvider } from './hooks/useTheme';
import { NotificationProvider } from './contexts/NotificationContext';
import SplashScreen from './components/SplashScreen';

function App() {
  const [showSplash, setShowSplash] = useState(true);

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
          <div className="min-h-screen font-sans antialiased bg-slate-50 dark:bg-slate-900">
            <AppRouter />
          </div>
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
