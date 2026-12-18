import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { LogoFull } from './Logo';
import Footer from './Footer';
import { EyeIcon, EyeOffIcon } from './icons';
import ProfileFields, { emptyProfile, inputClass, Field } from './ProfileFields';
import { validateProfile, checkPassword, LIMITS } from '../shared/validation.js';
import { ApiError, type ProfileInput } from '../services/appwrite';
import { friendlyAuthError } from '../services/errors';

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

type View = 'initial' | 'signIn' | 'signUp' | 'forgot';

const PasswordInput: React.FC<{
    id: string; value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string; error?: string; label: string; hint?: string;
}> = ({ id, value, onChange, autoComplete, placeholder, error, label, hint }) => {
    const [show, setShow] = useState(false);
    return (
        <Field id={id} label={label} error={error} hint={hint}>
            <div className="relative mt-1">
                <input
                    id={id}
                    type={show ? 'text' : 'password'}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    required
                    autoComplete={autoComplete}
                    placeholder={placeholder}
                    maxLength={256}
                    aria-invalid={Boolean(error) || undefined}
                    aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
                    className={inputClass.replace('mt-1 ', '') + ' pr-10'}
                />
                <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600" aria-label={show ? 'Hide password' : 'Show password'}>
                    {show ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                </button>
            </div>
        </Field>
    );
};

const primaryBtn = 'w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400';

const AuthPage: React.FC = () => {
    const [view, setView] = useState<View>('initial');
    const { signIn, signUp, requestPasswordReset } = useAuth();
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(false);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [profile, setProfile] = useState<ProfileInput>(emptyProfile);
    const [acceptTerms, setAcceptTerms] = useState(false);

    const go = (next: View) => {
        setView(next);
        setError(null);
        setNotice(null);
        setFieldErrors({});
        setPassword('');
        setConfirmPassword('');
    };

    const handleSignIn = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            await signIn(email, password);
        } catch (err) {
            setError(friendlyAuthError(err));
        } finally {
            setLoading(false);
        }
    };

    const handleSignUp = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        const errors: Record<string, string> = {};
        const parsed = validateProfile(profile);
        if (!parsed.ok) Object.assign(errors, parsed.errors);
        const pwError = checkPassword(password, { email, name: profile.fullName });
        if (pwError) errors.password = pwError;
        if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match.';
        if (!acceptTerms) errors.acceptTerms = 'You must accept the Terms of Service and Privacy Policy.';
        setFieldErrors(errors);
        if (Object.keys(errors).length) {
            setError('Please fix the highlighted fields.');
            return;
        }
        setLoading(true);
        try {
            await signUp(parsed.ok ? { ...parsed.value } : profile, email, password);
        } catch (err) {
            if (err instanceof ApiError && err.fields) setFieldErrors(err.fields);
            setError(friendlyAuthError(err));
        } finally {
            setLoading(false);
        }
    };

    const handleForgot = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            await requestPasswordReset(email);
            setNotice('If an account exists for that email, we have sent a link to reset your password. Check your inbox and spam folder.');
        } catch (err) {
            setError(friendlyAuthError(err));
        } finally {
            setLoading(false);
        }
    };

    const renderInitial = () => (
        <div className="w-full max-w-md space-y-8 text-center">
            <LogoFull className="w-full" />
            <div className="text-lg text-slate-600">
                <PitchCarousel />
            </div>
            <div className="space-y-4">
                <button onClick={() => go('signUp')} className={primaryBtn}>Create Account</button>
                <button onClick={() => go('signIn')} className="w-full flex justify-center py-3 px-4 border border-slate-300 rounded-md shadow-sm text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                    Sign In
                </button>
            </div>
        </div>
    );

    const renderSignIn = () => (
        <div className="w-full max-w-sm space-y-6 bg-white p-8 rounded-lg shadow-lg">
            <div className="text-center">
                <h1 className="text-3xl font-bold text-slate-800">Welcome Back</h1>
                <p className="mt-2 text-sm text-slate-600">
                    Or <button onClick={() => go('signUp')} className="font-medium text-blue-600 hover:text-blue-500">create a new account</button>
                </p>
            </div>
            <form onSubmit={handleSignIn} className="space-y-6" noValidate>
                <Field id="email-signin" label="Email address">
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" className={inputClass} />
                </Field>
                <div>
                    <PasswordInput id="password-signin" label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
                    <div className="mt-2 text-right">
                        <button type="button" onClick={() => go('forgot')} className="text-sm font-medium text-blue-600 hover:text-blue-500">Forgot password?</button>
                    </div>
                </div>
                {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
                <button type="submit" disabled={loading} className={primaryBtn}>{loading ? 'Signing In...' : 'Sign In'}</button>
            </form>
        </div>
    );

    const renderForgot = () => (
        <div className="w-full max-w-sm space-y-6 bg-white p-8 rounded-lg shadow-lg">
            <div className="text-center">
                <h1 className="text-2xl font-bold text-slate-800">Reset your password</h1>
                <p className="mt-2 text-sm text-slate-600">Enter your account email and we'll send you a reset link.</p>
            </div>
            {notice ? (
                <p role="status" className="text-sm text-green-800 bg-green-50 border border-green-200 p-3 rounded-md">{notice}</p>
            ) : (
                <form onSubmit={handleForgot} className="space-y-6">
                    <Field id="email-forgot" label="Email address">
                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" className={inputClass} />
                    </Field>
                    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
                    <button type="submit" disabled={loading} className={primaryBtn}>{loading ? 'Sending...' : 'Send reset link'}</button>
                </form>
            )}
            <p className="text-center text-sm">
                <button onClick={() => go('signIn')} className="font-medium text-blue-600 hover:text-blue-500">Back to sign in</button>
            </p>
        </div>
    );

    const renderSignUp = () => (
        <div className="w-full max-w-lg space-y-6 bg-white p-6 sm:p-8 rounded-lg shadow-lg my-6">
            <div className="text-center">
                <h1 className="text-3xl font-bold text-slate-800">Create your Account</h1>
                <p className="mt-2 text-sm text-slate-600">
                    Already have an account? <button onClick={() => go('signIn')} className="font-medium text-blue-600 hover:text-blue-500">Sign in</button>
                </p>
            </div>
            <form onSubmit={handleSignUp} className="space-y-4" noValidate>
                <ProfileFields value={profile} onChange={setProfile} errors={fieldErrors} idPrefix="signup" showPricing={false} />
                <Field id="email-signup" label="Email address" error={fieldErrors.email} hint="We'll send a link to confirm it. Customers can only send you files after you confirm.">
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" className={inputClass} />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <PasswordInput id="password-signup" label="Password" value={password} onChange={setPassword} autoComplete="new-password" placeholder={`Min. ${LIMITS.PASSWORD_MIN} characters`} error={fieldErrors.password} />
                    <PasswordInput id="confirm-password-signup" label="Confirm password" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" error={fieldErrors.confirmPassword} />
                </div>
                <div>
                    <label className="flex items-start gap-3 text-sm text-slate-700">
                        <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" aria-describedby={fieldErrors.acceptTerms ? 'terms-error' : undefined} />
                        <span>
                            I am at least 18, I agree to the <Link to="/terms" target="_blank" className="font-medium text-blue-600 underline">Terms of Service</Link>, and I have read the <Link to="/privacy" target="_blank" className="font-medium text-blue-600 underline">Privacy Policy</Link>. I will treat customers' documents as confidential.
                        </span>
                    </label>
                    {fieldErrors.acceptTerms && <p id="terms-error" className="mt-1 text-xs text-red-600">{fieldErrors.acceptTerms}</p>}
                </div>

                {error && <p role="alert" className="text-sm text-red-600 text-center">{error}</p>}
                <button type="submit" disabled={loading} className={primaryBtn}>{loading ? 'Creating Account...' : 'Create Account'}</button>
            </form>
        </div>
    );

    return (
        <div className="min-h-screen bg-slate-100 flex flex-col">
            <main className="flex-grow flex flex-col justify-center items-center p-4">
                {view === 'initial' && renderInitial()}
                {view === 'signIn' && renderSignIn()}
                {view === 'signUp' && renderSignUp()}
                {view === 'forgot' && renderForgot()}
            </main>
            <Footer />
        </div>
    );
};

export default AuthPage;
