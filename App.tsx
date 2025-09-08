
import React, { useState, useEffect } from 'react';
import { AppRouter } from './router';
import { AuthProvider } from './hooks/useAuth';
import SplashScreen from './components/SplashScreen';

function App() {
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
            <div className="min-h-screen bg-gray-50 font-sans antialiased">
                <AppRouter />
            </div>
        </AuthProvider>
    );
}

export default App;
