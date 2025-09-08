
import React, { useState, useEffect } from 'react';
import { AppRouter } from './router';
import { AuthProvider } from './hooks/useAuth';
import { ThemeProvider } from './hooks/useTheme';
import Footer from './components/Footer';
import SplashScreen from './components/SplashScreen';

function App() {
    const [showSplash, setShowSplash] = useState(true);

    useEffect(() => {
        const timer = setTimeout(() => {
            setShowSplash(false);
        }, 2500); // 2.5 seconds

        return () => clearTimeout(timer);
    }, []);

    // The ThemeProvider now handles the theme logic, so the direct useTheme() call is removed.
    // The splash screen is kept outside the main providers if it doesn't need them,
    // or can be moved inside if it needs theme context. For now, it's independent.
    if (showSplash) {
        return <SplashScreen />;
    }

    return (
        <ThemeProvider>
            <AuthProvider>
                <div className="min-h-screen bg-gray-50 dark:bg-slate-900 font-sans antialiased flex flex-col">
                    <div className="flex-grow">
                        <AppRouter />
                    </div>
                    <Footer />
                </div>
            </AuthProvider>
        </ThemeProvider>
    );
}

export default App;
