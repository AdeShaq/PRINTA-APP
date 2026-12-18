import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { readAuthLinkParams, scrubAuthLinkParams } from '../services/authLinks';
import { syncVerification } from '../services/appwrite';
import { friendlyAuthError } from '../services/errors';
import { LogoFull } from '../components/Logo';
import { SpinnerIcon } from '../components/icons';

const VerifyEmailPage: React.FC = () => {
    const { confirmEmail, user } = useAuth();
    const [state, setState] = useState<'working' | 'done' | 'error'>('working');
    const [message, setMessage] = useState('');
    const started = useRef(false);

    useEffect(() => {
        if (started.current) return; // StrictMode runs effects twice; the secret is single-use
        started.current = true;
        const { userId, secret } = readAuthLinkParams();
        scrubAuthLinkParams();
        if (!userId || !secret) {
            setState('error');
            setMessage('This confirmation link is invalid or incomplete.');
            return;
        }
        confirmEmail(userId, secret)
            .then(() => syncVerification().catch(() => {})) // needs a session; the dashboard re-syncs otherwise
            .then(() => setState('done'))
            .catch((err) => {
                setState('error');
                setMessage(friendlyAuthError(err));
            });
    }, [confirmEmail]);

    return (
        <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4">
            <LogoFull className="w-full max-w-xs mb-6" />
            <div className="w-full max-w-sm bg-white p-8 rounded-lg shadow-lg text-center space-y-4">
                {state === 'working' && <p className="flex items-center justify-center gap-2 text-slate-600"><SpinnerIcon className="w-5 h-5" /> Confirming your email…</p>}
                {state === 'done' && (
                    <>
                        <h1 className="text-2xl font-bold text-slate-800">Email confirmed</h1>
                        <p className="text-sm text-slate-600">Customers can now send you files.</p>
                        <Link to={user ? '/dashboard' : '/auth'} className="inline-block text-sm font-medium text-blue-600 hover:text-blue-500">{user ? 'Go to your dashboard' : 'Sign in'}</Link>
                    </>
                )}
                {state === 'error' && (
                    <>
                        <h1 className="text-xl font-bold text-slate-800">We couldn't confirm your email</h1>
                        <p role="alert" className="text-sm text-red-700">{message}</p>
                        <p className="text-sm text-slate-600">Sign in and use "Resend email" on your dashboard to get a new link.</p>
                        <Link to="/auth" className="inline-block text-sm font-medium text-blue-600 hover:text-blue-500">Go to sign in</Link>
                    </>
                )}
            </div>
        </div>
    );
};

export default VerifyEmailPage;
