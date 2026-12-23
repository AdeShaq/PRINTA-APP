import React, { useState } from 'react';
import { XIcon } from './icons';
import { useAuth } from '../hooks/useAuth';
import toast from 'react-hot-toast';

// Password recovery is by email only. The old "identity verification" option
// changed a password after checking the business name, phone and account
// number, details that are visible on the public upload page, so anyone could
// have taken over an account with it.

const inputClass = "mt-1 block w-full px-3 py-2 bg-surface dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm";

const ForgotPasswordModal: React.FC<{
    onClose: () => void;
}> = ({ onClose }) => {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sent, setSent] = useState(false);
    const { sendPasswordReset } = useAuth();

    const handleEmailReset = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            await sendPasswordReset(email);
            setSent(true);
            toast.success('Check your email for a reset link.');
        } catch (err: any) {
            setError(err?.code === 429 ? 'Too many reset requests from this network. Wait about 15 minutes, then try again.' : 'Could not send the reset link. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
            <div role="dialog" aria-modal="true" aria-labelledby="forgot-title" className="card shadow-xl w-full max-w-md text-center p-6 relative">
                <button
                    onClick={onClose}
                    className="absolute top-3 right-3 p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full"
                    aria-label="Close"
                >
                    <XIcon className="w-6 h-6" />
                </button>
                <h3 id="forgot-title" className="text-xl font-semibold text-slate-900 dark:text-white">Reset your password</h3>
                {sent ? (
                    <p role="status" className="mt-4 text-sm text-green-800 dark:text-green-300 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-md p-3">
                        If an account exists for that email, we have sent a link to reset your password. Check your inbox and spam folder.
                    </p>
                ) : (
                    <form onSubmit={handleEmailReset} className="mt-4 space-y-4">
                        <p className="text-sm text-slate-500 dark:text-slate-400">Enter your account email and we'll send you a reset link.</p>
                        <div>
                            <label htmlFor="email-reset" className="label">Email</label>
                            <input id="email-reset" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required className={inputClass} />
                        </div>
                        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
                        <div className="flex gap-3">
                            <button type="button" onClick={onClose} className="btn btn-secondary w-full">Cancel</button>
                            <button type="submit" disabled={loading} className="btn btn-primary w-full">
                                {loading ? 'Sending...' : 'Send Reset Link'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};

export default ForgotPasswordModal;
