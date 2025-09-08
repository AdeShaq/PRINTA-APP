
import React, { useState, useEffect } from 'react';
import { AppRouter } from './router';
import { AuthProvider } from './hooks/useAuth';
import { useTheme } from './hooks/useTheme';
import Footer from './components/Footer';
import SplashScreen from './components/SplashScreen';

function App() {
    useTheme(); // Initialize theme detection
    const [showSplash, setShowSplash] = useState(true);

    useEffect(() => {
        const timer = setTimeout(() => {
            setShowSplash(false);
        }, 2500); // 2.5 seconds

        return () => clearTimeout(timer);
    }, []);

    if (showSplash) {
        return <SplashScreen />;
    }

    return (
        <AuthProvider>
            <div className="min-h-screen bg-gray-50 dark:bg-slate-900 font-sans antialiased flex flex-col">
                <div className="flex-grow">
                    <AppRouter />
                </div>
                <Footer />
            </div>
        </AuthProvider>
    );
}

export default App;
