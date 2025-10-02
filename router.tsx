import React from 'react';
import { HashRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import AuthPage from './components/AuthPage';
import DashboardPage from './components/DashboardPage';
import CustomerPage from './components/CustomerPage';
import { useAuth } from './hooks/useAuth';
import { LogoFull } from './components/Logo';
import { SpinnerIcon } from './components/icons';

const LoadingSplash: React.FC = () => (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex flex-col justify-center items-center">
      <LogoFull className="w-full max-w-sm" />
      <div className="mt-8 flex items-center gap-3 text-slate-500 dark:text-slate-400">
          <SpinnerIcon className="w-5 h-5" />
          <span>Connecting securely...</span>
      </div>
    </div>
);

const ProtectedRoute: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSplash />;
  return user ? <Outlet /> : <Navigate to="/auth" replace />;
};

const PublicRoute: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSplash />;
  return user ? <Navigate to="/dashboard" replace /> : <Outlet />;
};

export const AppRouter = () => {
  return (
    <HashRouter>
      <Routes>
        <Route element={<PublicRoute />}>
          <Route path="/auth" element={<AuthPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardPage />} />
        </Route>
        <Route path="/p/:printerId" element={<CustomerPage />} />
        <Route path="*" element={<Navigate to="/dashboard" />} />
      </Routes>
    </HashRouter>
  );
};