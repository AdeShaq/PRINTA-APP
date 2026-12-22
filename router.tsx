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
import PrivacyPage from './pages/PrivacyPage';
import TermsPage from './pages/TermsPage';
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

import { AdminProvider } from './contexts/AdminContext';
import AdminLogin from './components/admin/AdminLogin';
import AdminLayout from './components/admin/AdminLayout';
import AdminDashboard from './components/admin/AdminDashboard';
import VendorManager from './components/admin/VendorManager';
import SystemHealthPage from './components/admin/SystemHealthPage';
import StorageManager from './components/admin/StorageManager';
import BroadcastManager from './components/admin/BroadcastManager';
import AuditLogViewer from './components/admin/AuditLogViewer';
import DataExportPage from './components/admin/DataExportPage';
import AccessControlManager from './components/admin/AccessControlManager';

// ... (existing imports)

export const AppRouter = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Admin Routes */}
        <Route path="/admin/login" element={
          <AdminProvider>
            <AdminLogin />
          </AdminProvider>
        } />

        <Route path="/admin" element={
          <AdminProvider>
            <AdminLayout />
          </AdminProvider>
        }>
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="vendors" element={<VendorManager />} />
          <Route path="health" element={<SystemHealthPage />} />
          {/* <Route path="storage" element={<StorageManager />} /> */}
          <Route path="broadcasts" element={<BroadcastManager />} />
          <Route path="logs" element={<AuditLogViewer />} />
          <Route path="export" element={<DataExportPage />} />
          <Route path="access" element={<AccessControlManager />} />
          {/* Future Admin Routes will go here */}
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
        </Route>

        <Route element={<PublicRoute />}>
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardPage />} />
        </Route>
        {/* Publicly accessible pages */}
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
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