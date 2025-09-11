
import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import AuthPage from './components/AuthPage';
import DashboardPage from './components/DashboardPage';
import CustomerPage from './components/CustomerPage';
import { useAuth } from './hooks/useAuth';
import { LogoFull } from './components/Logo';
import { SpinnerIcon } from './components/icons';
import React, { useState, useEffect } from 'react';

// A component to show while auth state is loading
const LoadingSplash: React.FC = () => (
    <div className="fixed inset-0 bg-white flex flex-col justify-center items-center z-[100]">
        <style>
            {`
            @keyframes pulse {
                0%, 100% { transform: scale(1); opacity: 1; }
                50% { transform: scale(1.05); opacity: 0.9; }
            }
            .animate-pulse-logo {
                animation: pulse 2.5s infinite ease-in-out;
            }
            `}
        </style>
        <LogoFull className="w-full max-w-xs animate-pulse-logo" />
    </div>
);


const PrivateRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user } = useAuth();
  return user ? children : <Navigate to="/auth" />;
};

export const AppRouter = () => {
    const { user, loading: authLoading } = useAuth();
    const [isSplashVisible, setIsSplashVisible] = useState(true);

    useEffect(() => {
        const timer = setTimeout(() => {
            setIsSplashVisible(false);
        }, 2500); // 2.5 seconds

        return () => clearTimeout(timer);
    }, []);

    // Show splash screen for at least 2.5s, and wait for auth to be ready.
    if (isSplashVisible || authLoading) {
        return <LoadingSplash />;
    }

  return (
    <HashRouter>
      <Routes>
        <Route path="/auth" element={user ? <Navigate to="/dashboard" /> : <AuthPage />} />
        <Route path="/dashboard" element={<PrivateRoute><DashboardPage /></PrivateRoute>} />
        <Route path="/p/:printerId" element={<CustomerPage />} />
        <Route path="*" element={<Navigate to={user ? "/dashboard" : "/auth"} />} />
      </Routes>
    </HashRouter>
  );
};