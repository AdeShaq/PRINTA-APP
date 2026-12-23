import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import type { Printer } from '../types';
import { LogoFull } from './Logo';
import Footer from './Footer';
import { Link } from 'react-router-dom';
import { NIGERIAN_BANKS, validateProfile, checkPassword, LIMITS } from '../shared/validation.js';
import { ApiError } from '../services/appwrite';
import { EyeIcon, EyeOffIcon } from './icons';
import ForgotPasswordModal from './ForgotPasswordModal';

const pitchPhrases = [
    "The most seamless printing experience.",
    "Your documents, printed and ready.",
    "Upload, pay, and print. It's that simple.",
    "Quality printing at your fingertips.",
    "Connecting you to printers, effortlessly."
];

const PitchCarousel: React.FC = () => {
    const [currentIndex, setCurrentIndex] = useState(0);

    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentIndex(prevIndex => (prevIndex + 1) % pitchPhrases.length);
        }, 3000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="relative h-12 flex items-center justify-center">
            {pitchPhrases.map((phrase, index) => (
                <span
                    key={index}
                    className={`absolute transition-opacity duration-1000 ease-in-out ${index === currentIndex ? 'opacity-100' : 'opacity-0'}`}
                >
                    {phrase}
                </span>
            ))}
        </div>
    );
};

const PasswordInput: React.FC<{
    label: string;
    id: string;
    value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    required?: boolean;
    placeholder?: string;
    className?: string;
}> = ({ label, id, value, onChange, required = false, placeholder = '', className = '' }) => {
    const [showPassword, setShowPassword] = useState(false);

    return (
        <div className="relative">
            <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</label>
            <input
                id={id}
                type={showPassword ? 'text' : 'password'}
                value={value}
                onChange={onChange}
                required={required}
                placeholder={placeholder}
                className={className}
            />
            <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 top-6 pr-3 flex items-center text-sm leading-5 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                aria-label={showPassword ? "Hide password" : "Show password"}
            >
                {showPassword ? (
                    <EyeOffIcon className="h-5 w-5" />
                ) : (
                    <EyeIcon className="h-5 w-5" />
                )}
            </button>
        </div>
    );
};

const AuthPage: React.FC = () => {
    const [view, setView] = useState<'initial' | 'signIn' | 'signUp'>('initial');
    const [isForgotPasswordModalOpen, setIsForgotPasswordModalOpen] = useState(false);
    const { signIn, signUp } = useAuth();
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    // Form state
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [fullName, setFullName] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [businessAddress, setBusinessAddress] = useState('');
    const [bankName, setBankName] = useState('');
    const [accountNumber, setAccountNumber] = useState('');
    const [accountName, setAccountName] = useState('');
    const [acceptTerms, setAcceptTerms] = useState(false);

    const handleSignIn = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            await signIn(email, password);
            // Navigation will be handled by the router
        } catch (err: any) {
            setError(err.message || 'Failed to sign in.');
        } finally {
            setLoading(false);
        }
    };

    const handleSignUp = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }
        const passwordProblem = checkPassword(password, { email, name: fullName });
        if (passwordProblem) {
            setError(passwordProblem);
            return;
        }
        // Check the profile before creating the account, so a typo cannot leave a half-made account.
        const parsed = validateProfile({ fullName, phoneNumber, businessAddress, bankName, accountNumber, accountName });
        if (!parsed.ok) {
            setError(Object.values(parsed.errors)[0]);
            return;
        }
        if (!acceptTerms) {
            setError('Please accept the Terms of Service and Privacy Policy.');
            return;
        }
        setLoading(true);
        try {
            await signUp(parsed.value, email, password, acceptTerms);
            // Router will handle navigation
        } catch (err: any) {
            setError(err instanceof ApiError ? err.message : (err.message || 'Failed to create account.'));
        } finally {
            setLoading(false);
        }
    };

    const commonInputClass = "mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm";

    const renderInitial = () => (
        <div className="w-full max-w-md space-y-8 text-center">
            <LogoFull className="w-full" />
            <div className="text-lg text-slate-600 dark:text-slate-400">
                <PitchCarousel />
            </div>
            <div className="space-y-4">
                <button
                    onClick={() => setView('signUp')}
                    className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                    Create Account
                </button>
                <button
                    onClick={() => setView('signIn')}
                    className="w-full flex justify-center py-3 px-4 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                    Sign In
                </button>
            </div>
        </div>
    );

    const renderSignIn = () => (
        <div className="w-full max-w-sm space-y-6 bg-white dark:bg-slate-800 p-8 rounded-lg shadow-lg">
            <div className="text-center">
                <h2 className="text-3xl font-semibold text-slate-800 dark:text-slate-200">Welcome Back</h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                    Or <button onClick={() => setView('signUp')} className="font-medium text-blue-600 hover:text-blue-500">create a new account</button>
                </p>
            </div>
            <form onSubmit={handleSignIn} className="space-y-6">
                <div>
                    <label htmlFor="email-signin" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Email Address</label>
                    <input id="email-signin" type="email" value={email} onChange={e => setEmail(e.target.value)} required className={commonInputClass} />
                </div>
                <PasswordInput
                    label="Password"
                    id="password-signin"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    className={commonInputClass}
                />
                <div className="text-sm text-right">
                    <button
                        type="button"
                        onClick={() => setIsForgotPasswordModalOpen(true)}
                        className="font-medium text-blue-600 hover:text-blue-500"
                    >
                        Forgot Password?
                    </button>
                </div>
                {error && <p className="text-sm text-red-600">{error}</p>}
                <div>
                    <button type="submit" disabled={loading} className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400">
                        {loading ? 'Signing In...' : 'Sign In'}
                    </button>
                </div>
            </form>
        </div>
    );

    const renderSignUp = () => (
        <div className="w-full max-w-md space-y-6 bg-white dark:bg-slate-800 p-8 rounded-lg shadow-lg">
            <div className="text-center">
                <h2 className="text-3xl font-semibold text-slate-800 dark:text-slate-200">Create your Account</h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                    Already have an account? <button onClick={() => setView('signIn')} className="font-medium text-blue-600 hover:text-blue-500">Sign in</button>
                </p>
            </div>
            <form onSubmit={handleSignUp} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="fullName" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Full Name</label>
                        <input id="fullName" type="text" value={fullName} onChange={e => setFullName(e.target.value)} required className={commonInputClass} />
                    </div>
                    <div>
                        <label htmlFor="phoneNumber" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Phone Number</label>
                        <input id="phoneNumber" type="tel" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} required className={commonInputClass} />
                    </div>
                </div>
                <div>
                    <label htmlFor="email-signup" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Email Address</label>
                    <input id="email-signup" type="email" value={email} onChange={e => setEmail(e.target.value)} required className={commonInputClass} />
                </div>
                <PasswordInput
                    label="Password"
                    id="password-signup"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    placeholder={`Min. ${LIMITS.PASSWORD_MIN} characters`}
                    className={commonInputClass}
                />
                <PasswordInput
                    label="Confirm Password"
                    id="confirm-password-signup"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    required
                    className={commonInputClass}
                />
                <div>
                    <label htmlFor="businessAddress" className="block text-sm font-medium text-gray-700 dark:text-slate-300">Business Address</label>
                    <input id="businessAddress" type="text" value={businessAddress} onChange={e => setBusinessAddress(e.target.value)} required className={commonInputClass} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="bankName" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Bank Name</label>
                        <select
                            id="bankName"
                            value={bankName}
                            onChange={e => setBankName(e.target.value)}
                            required
                            className={commonInputClass}
                        >
                            <option value="" disabled>Select a bank</option>
                            {NIGERIAN_BANKS.map(bank => (
                                <option key={bank} value={bank}>
                                    {bank}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="accountNumber" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Account Number</label>
                        <input id="accountNumber" type="text" inputMode="numeric" pattern="\d{10}" maxLength={10} value={accountNumber} onChange={e => setAccountNumber(e.target.value.replace(/\D/g, ''))} required className={commonInputClass} />
                    </div>
                </div>
                <div>
                    <label htmlFor="accountName" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Account Name <span className="font-normal text-slate-400">(as your bank shows it)</span></label>
                    <input id="accountName" type="text" value={accountName} maxLength={LIMITS.ACCOUNT_NAME_MAX} onChange={e => setAccountName(e.target.value)} className={commonInputClass} />
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Shown to customers so they can confirm they are paying the right account.</p>
                </div>
                <label className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
                    <input type="checkbox" checked={acceptTerms} onChange={e => setAcceptTerms(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
                    <span>I am at least 18, I agree to the <Link to="/terms" target="_blank" className="font-medium text-blue-600 underline">Terms of Service</Link>, and I have read the <Link to="/privacy" target="_blank" className="font-medium text-blue-600 underline">Privacy Policy</Link>. I will keep customers' documents confidential.</span>
                </label>

                {error && <p className="text-sm text-red-600">{error}</p>}

                <div>
                    <button type="submit" disabled={loading} className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400">
                        {loading ? 'Creating Account...' : 'Create Account'}
                    </button>
                </div>
            </form>
        </div>
    );

    return (
        <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex flex-col">
            {isForgotPasswordModalOpen && (
                <ForgotPasswordModal
                    onClose={() => setIsForgotPasswordModalOpen(false)}
                />
            )}
            <main className="flex-grow flex flex-col justify-center items-center p-4">
                {view === 'initial' && renderInitial()}
                {view === 'signIn' && renderSignIn()}
                {view === 'signUp' && renderSignUp()}
            </main>
            <Footer />
        </div>
    );
};

export default AuthPage;