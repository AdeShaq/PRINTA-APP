import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import AuthPage from './components/AuthPage';
import DashboardPage from './components/DashboardPage';
import CustomerPage from './components/CustomerPage';
import CodeEntryPage from './components/CodeEntryPage';
import FileHistoryPage from './components/FileHistoryPage';
import ScannedHistoryPage from './components/ScannedHistoryPage';
import PaymentPage from './components/PaymentPage';
import RequestHistoryPage from './components/RequestHistoryPage';
import ResetPasswordPage from './components/ResetPasswordPage';
import { useAuth } from './hooks/useAuth';
import { ThemeProvider } from './hooks/useTheme';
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

const RootRedirect: React.FC = () => {
    const { user } = useAuth();
    // If user is logged in, default to dashboard. Otherwise, default to code entry page.
    return <Navigate to={user ? "/dashboard" : "/code"} replace />;
};

export const AppRouter = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicRoute />}>
          <Route path="/auth" element={<AuthPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardPage />} />
        </Route>
        {/* Publicly accessible pages */}
        <Route path="/code" element={<CodeEntryPage />} />
        <Route path="/p/:printerId" element={<ThemeProvider><CustomerPage /></ThemeProvider>} />
        <Route path="/history/files" element={<ThemeProvider><FileHistoryPage /></ThemeProvider>} />
        <Route path="/history/scanned" element={<ThemeProvider><ScannedHistoryPage /></ThemeProvider>} />
        <Route path="/history/requests" element={<ThemeProvider><RequestHistoryPage /></ThemeProvider>} />
        <Route path="/payment/:receiptId" element={<ThemeProvider><PaymentPage /></ThemeProvider>} />

        {/* Handle root and any other unmatched routes */}
        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </BrowserRouter>
  );
};