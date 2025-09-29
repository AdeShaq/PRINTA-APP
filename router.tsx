import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import AuthPage from './components/AuthPage';
import DashboardPage from './components/DashboardPage';
import CustomerPage from './components/CustomerPage';
import { useAuth } from './hooks/useAuth';
import { LogoFull } from './components/Logo';
import { SpinnerIcon } from './components/icons';

// A component to show while auth state is loading
const LoadingSplash: React.FC = () => (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center items-center">
      <LogoFull className="w-full max-w-sm" />
      <div className="mt-8 flex items-center gap-3 text-slate-500">
          <SpinnerIcon className="w-5 h-5" />
          <span>Connecting securely...</span>
      </div>
    </div>
);


const PrivateRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, loading } = useAuth();

  // This check is crucial. It prevents a flicker or incorrect redirect to /auth
  // while the session is still being verified on a page refresh.
  if (loading) {
    return <LoadingSplash />;
  }

  return user ? children : <Navigate to="/auth" />;
};

export const AppRouter = () => {
  const { user, loading } = useAuth();

  if (loading) {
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