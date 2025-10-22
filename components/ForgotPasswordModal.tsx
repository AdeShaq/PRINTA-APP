import React, { useState } from 'react';
import { MailIcon, ShieldCheckIcon, XIcon } from './icons';
import { useAuth } from '../hooks/useAuth';
import toast from 'react-hot-toast';
import { executeVerification } from '../services/appwrite';

const ForgotPasswordModal: React.FC<{
    onClose: () => void;
}> = ({ onClose }) => {
    const [view, setView] = useState<'initial' | 'email' | 'verification'>('initial');
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { sendPasswordReset } = useAuth();
    const [phoneNumber, setPhoneNumber] = useState('');
    const [accountNumber, setAccountNumber] = useState('');
    const [businessName, setBusinessName] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [verificationStep, setVerificationStep] = useState(0);

    const handleEmailReset = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            await sendPasswordReset(email);
            toast.success('Password reset link sent to your email.');
            onClose();
        } catch (err: any) {
            setError(err.message || 'Failed to send reset link.');
        } finally {
            setLoading(false);
        }
    };

    const renderInitial = () => (
        <>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Forgot Your Password?</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                Choose an option below to regain access to your account.
            </p>
            <div className="mt-6 space-y-4">
                <button
                    onClick={() => setView('email')}
                    className="w-full flex items-center justify-center gap-3 px-4 py-3 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                    <MailIcon className="w-5 h-5" />
                    Reset Password via Email
                </button>
                <button
                    onClick={() => setView('verification')}
                    className="w-full flex items-center justify-center gap-3 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 border border-slate-300 dark:border-slate-600 rounded-md"
                >
                    <ShieldCheckIcon className="w-5 h-5" />
                    Change Password with Identity Verification
                </button>
            </div>
        </>
    );

    const renderEmailForm = () => (
        <>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Reset Password via Email</h3>
            <form onSubmit={handleEmailReset} className="mt-4 space-y-4">
                <div>
                    <label htmlFor="email-reset" className="block text-sm font-medium text-gray-700 dark:text-gray-300 text-left">Email Address</label>
                    <input
                        id="email-reset"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    />
                </div>
                {error && <p className="text-sm text-red-600">{error}</p>}
                <div className="flex gap-3">
                    <button type="button" onClick={() => setView('initial')} className="w-full justify-center py-2 px-4 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700">Back</button>
                    <button type="submit" disabled={loading} className="w-full justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400">
                        {loading ? 'Sending...' : 'Send Reset Link'}
                    </button>
                </div>
            </form>
        </>
    );

    const renderVerificationForm = () => {
        const handleVerification = async (e: React.FormEvent) => {
            e.preventDefault();
            setError(null);
            setLoading(true);
            try {
                await executeVerification({
                    phoneNumber,
                    email,
                    accountNumber,
                    businessName,
                    newPassword
                });
                toast.success('Password changed successfully!');
                onClose();
            } catch (err: any) {
                setError(err.message || 'Failed to change password.');
            } finally {
                setLoading(false);
            }
        };

        return (
            <>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">Identity Verification</h3>
                <form onSubmit={handleVerification} className="mt-4 space-y-4">
                    <div>
                        <label htmlFor="phoneNumber" className="block text-sm font-medium text-gray-700 dark:text-gray-300 text-left">Phone Number</label>
                        <input id="phoneNumber" type="tel" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
                    </div>
                    <div>
                        <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 text-left">Email Address</label>
                        <input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
                    </div>
                    <div>
                        <label htmlFor="accountNumber" className="block text-sm font-medium text-gray-700 dark:text-gray-300 text-left">Account Number</label>
                        <input id="accountNumber" type="text" value={accountNumber} onChange={e => setAccountNumber(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
                    </div>
                    <div>
                        <label htmlFor="businessName" className="block text-sm font-medium text-gray-700 dark:text-gray-300 text-left">Registered Business Name</label>
                        <input id="businessName" type="text" value={businessName} onChange={e => setBusinessName(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
                    </div>
                    <div>
                        <label htmlFor="newPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 text-left">New Password</label>
                        <input id="newPassword" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required minLength={8} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
                    </div>
                    {error && <p className="text-sm text-red-600">{error}</p>}
                    <div className="flex gap-3">
                        <button type="button" onClick={() => setView('initial')} className="w-full justify-center py-2 px-4 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700">Back</button>
                        <button type="submit" disabled={loading} className="w-full justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400">
                            {loading ? 'Verifying...' : 'Change Password'}
                        </button>
                    </div>
                </form>
            </>
        );
    }

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-md text-center p-6 relative">
                <button
                    onClick={onClose}
                    className="absolute top-3 right-3 p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full"
                    aria-label="Close"
                >
                    <XIcon className="w-6 h-6" />
                </button>
                {view === 'initial' && renderInitial()}
                {view === 'email' && renderEmailForm()}
                {view === 'verification' && renderVerificationForm()}
            </div>
        </div>
    );
};

export default ForgotPasswordModal;