import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { readAuthLinkParams, scrubAuthLinkParams } from '../services/authLinks';
import { checkPassword, LIMITS } from '../shared/validation.js';
import { friendlyAuthError } from '../services/errors';
import { inputClass } from '../components/ProfileFields';
import { LogoFull } from '../components/Logo';

const ResetPasswordPage: React.FC = () => {
    const { completePasswordReset } = useAuth();
    const [params] = useState(readAuthLinkParams);
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState(false);
    const [loading, setLoading] = useState(false);

    useEffect(() => { scrubAuthLinkParams(); }, []);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        const problem = checkPassword(password);
        if (problem) return setError(problem);
        if (password !== confirm) return setError('Passwords do not match.');
        if (!params.userId || !params.secret) return setError('This reset link is incomplete. Please request a new one.');
        setLoading(true);
        setError(null);
        try {
            await completePasswordReset(params.userId, params.secret, password);
            setDone(true);
        } catch (err) {
            setError(friendlyAuthError(err));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4">
            <LogoFull className="w-full max-w-xs mb-6" />
            <div className="w-full max-w-sm bg-white p-8 rounded-lg shadow-lg space-y-6">
                <h1 className="text-2xl font-bold text-slate-800 text-center">Choose a new password</h1>
                {done ? (
                    <div className="text-center space-y-4">
                        <p role="status" className="text-sm text-green-800 bg-green-50 border border-green-200 p-3 rounded-md">Your password has been changed. Other devices stay signed in until you sign out there.</p>
                        <Link to="/auth" className="inline-block text-sm font-medium text-blue-600 hover:text-blue-500">Go to sign in</Link>
                    </div>
                ) : !params.userId || !params.secret ? (
                    <div className="text-center space-y-4">
                        <p role="alert" className="text-sm text-red-700">This reset link is invalid or incomplete.</p>
                        <Link to="/auth" className="inline-block text-sm font-medium text-blue-600 hover:text-blue-500">Request a new link</Link>
                    </div>
                ) : (
                    <form onSubmit={submit} className="space-y-4">
                        <div>
                            <label htmlFor="new-password" className="block text-sm font-medium text-gray-700">New password</label>
                            <input id="new-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" minLength={LIMITS.PASSWORD_MIN} maxLength={256} className={inputClass} />
                        </div>
                        <div>
                            <label htmlFor="confirm-new-password" className="block text-sm font-medium text-gray-700">Confirm new password</label>
                            <input id="confirm-new-password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" maxLength={256} className={inputClass} />
                        </div>
                        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
                        <button type="submit" disabled={loading} className="w-full py-3 px-4 rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400">{loading ? 'Saving…' : 'Save new password'}</button>
                    </form>
                )}
            </div>
        </div>
    );
};

export default ResetPasswordPage;
