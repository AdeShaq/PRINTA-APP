import React, { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import AuthPage from './components/AuthPage';
import CustomerPage from './components/CustomerPage';
import { useAuth } from './hooks/useAuth';
import { LogoFull } from './components/Logo';
import { SpinnerIcon } from './components/icons';

const DashboardPage = lazy(() => import('./components/DashboardPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage'));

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
    const { user } = useAuth();
    return user ? children : <Navigate to="/auth" replace />;
};

export const AppRouter = () => {
    const { user, loading } = useAuth();

    if (loading) return <LoadingSplash />;

    return (
        <HashRouter>
            <Suspense fallback={<LoadingSplash />}>
                <Routes>
                    <Route path="/auth" element={user ? <Navigate to="/dashboard" replace /> : <AuthPage />} />
                    <Route path="/dashboard" element={<PrivateRoute><DashboardPage /></PrivateRoute>} />
                    <Route path="/p/:printerId" element={<CustomerPage />} />
                    <Route path="/privacy" element={<PrivacyPage />} />
                    <Route path="/terms" element={<TermsPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                    <Route path="/verify-email" element={<VerifyEmailPage />} />
                    <Route path="*" element={<Navigate to={user ? '/dashboard' : '/auth'} replace />} />
                </Routes>
            </Suspense>
        </HashRouter>
    );
};
