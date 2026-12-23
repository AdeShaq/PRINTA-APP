import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { LogoNavbar } from './Logo';
import Footer from './Footer';
import ThemeToggleButton from './ThemeToggleButton';
import { Link } from 'react-router-dom';
import { NIGERIAN_BANKS, validateProfile, checkPassword, LIMITS } from '../shared/validation.js';
import { ApiError } from '../services/appwrite';
import { EyeIcon, EyeOffIcon, ArrowLeftIcon, CheckIcon } from './icons';
import BrandBand from './BrandBand';
import BlurText from './bits/BlurText';
import QueuePreview from './QueuePreview';
import ForgotPasswordModal from './ForgotPasswordModal';
import { useLockout } from '../hooks/useLockout';
import { lockRemaining, recordFailure, recordSuccess, attemptsLeft, formatWait, describeAuthError } from '../services/authGuard';

const SIGNIN_FORM = 'printer-signin';
import { DrawCheckbox } from './easy/DrawCheckbox';

const PasswordInput: React.FC<{
    label: string;
    id: string;
    value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    required?: boolean;
    placeholder?: string;
    autoComplete?: string;
}> = ({ label, id, value, onChange, required = false, placeholder = '', autoComplete }) => {
    const [showPassword, setShowPassword] = useState(false);

    return (
        <div>
            <label htmlFor={id} className="label">{label}</label>
            <div className="relative">
                <input
                    id={id}
                    type={showPassword ? 'text' : 'password'}
                    value={value}
                    onChange={onChange}
                    required={required}
                    placeholder={placeholder}
                    autoComplete={autoComplete}
                    className="field pr-10"
                />
                <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 w-10 grid place-items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                    {showPassword ? <EyeOffIcon className="h-[18px] w-[18px]" /> : <EyeIcon className="h-[18px] w-[18px]" />}
                </button>
            </div>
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

    const go = (next: typeof view) => { setError(null); setView(next); };

    const [lockLeft, refreshLock] = useLockout(SIGNIN_FORM);
    const [needsReset, setNeedsReset] = useState(false);

    const handleSignIn = async (e: React.FormEvent) => {
        e.preventDefault();
        if (lockRemaining(SIGNIN_FORM) > 0) return;
        setError(null);
        setNeedsReset(false);
        setLoading(true);
        try {
            await signIn(email, password);
            recordSuccess(SIGNIN_FORM);
            // Navigation will be handled by the router
        } catch (err: any) {
            const { kind, message } = describeAuthError(err);
            if (kind === 'wrong-password') {
                const wait = recordFailure(SIGNIN_FORM);
                const left = attemptsLeft(SIGNIN_FORM);
                setError(wait > 0
                    ? `${message} For your security, sign-in is paused for ${formatWait(wait)}.`
                    : left <= 2 ? `${message} ${left} attempt${left === 1 ? '' : 's'} left before a short pause.` : message);
                refreshLock();
            } else {
                setError(message);
                if (kind === 'breached-reset') setNeedsReset(true);
            }
        } finally {
            setLoading(false);
        }
    };

    const handleSignUp = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        if (password !== confirmPassword) {
            setError('The passwords do not match.');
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
            setError('Accept the Terms of Service and Privacy Policy to continue.');
            return;
        }
        setLoading(true);
        try {
            await signUp(parsed.value, email, password, acceptTerms);
            // Router will handle navigation
        } catch (err: any) {
            setError(err instanceof ApiError ? err.message : describeAuthError(err).message || 'Could not create the account.');
        } finally {
            setLoading(false);
        }
    };

    const errorText = error && <p role="alert" className="text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/20 p-3 rounded-lg">{error}</p>;

    const renderInitial = () => (
        <div className="w-full max-w-md animate-enter">
            <h1 className="text-[32px] leading-tight font-semibold tracking-tight text-slate-900 dark:text-white">PRINTA for print shops</h1>
            <p className="mt-2 text-base text-slate-600 dark:text-slate-400">Create your shop in a few minutes, or sign in to your queue.</p>
            <div className="mt-8 grid gap-3">
                <button onClick={() => go('signUp')} className="btn btn-primary btn-lg w-full">Create Account</button>
                <button onClick={() => go('signIn')} className="btn btn-secondary btn-lg w-full">Sign In</button>
            </div>
            <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
                Sending files to a shop? <Link to="/code" className="text-slate-900 dark:text-white underline underline-offset-2">Enter its code</Link>
            </p>
        </div>
    );

    const renderSignIn = () => (
        <div className="w-full max-w-sm animate-enter">
            <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-slate-900 dark:text-white">Sign in to your shop</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                New to PRINTA? <button onClick={() => go('signUp')} className="font-medium text-blue-600 dark:text-blue-400 hover:underline">Create an account</button>
            </p>
            <form onSubmit={handleSignIn} className="card mt-6 p-6 space-y-5">
                <div>
                    <label htmlFor="email-signin" className="label">Email</label>
                    <input id="email-signin" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" className="field" />
                </div>
                <div>
                    <PasswordInput label="Password" id="password-signin" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" />
                    <div className="mt-2 text-right">
                        <button type="button" onClick={() => setIsForgotPasswordModalOpen(true)} className="text-[13px] text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors">
                            Forgot password?
                        </button>
                    </div>
                </div>
                {errorText}
                {needsReset && (
                    <button type="button" onClick={() => setIsForgotPasswordModalOpen(true)} className="btn btn-secondary w-full">Reset my password</button>
                )}
                <button type="submit" disabled={loading || lockLeft > 0} className="btn btn-primary btn-lg w-full">
                    {loading ? 'Signing in…' : lockLeft > 0 ? <span className="num">Try again in {lockLeft}s</span> : 'Sign In'}
                </button>
            </form>
        </div>
    );

    const renderSignUp = () => (
        <div className="w-full max-w-lg animate-enter">
            <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-slate-900 dark:text-white">Set up your print shop</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Already have an account? <button onClick={() => go('signIn')} className="font-medium text-blue-600 dark:text-blue-400 hover:underline">Sign in</button>
            </p>
            <form onSubmit={handleSignUp} className="card mt-6 p-6 space-y-6">
                <fieldset className="space-y-4">
                    <legend className="text-sm font-medium text-slate-900 dark:text-white mb-3">Your shop</legend>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="fullName" className="label">Shop or full name</label>
                            <input id="fullName" type="text" value={fullName} onChange={e => setFullName(e.target.value)} required autoComplete="organization" className="field" />
                        </div>
                        <div>
                            <label htmlFor="phoneNumber" className="label">Phone number</label>
                            <input id="phoneNumber" type="tel" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} required autoComplete="tel" placeholder="0803 123 4567" className="field" />
                        </div>
                    </div>
                    <div>
                        <label htmlFor="businessAddress" className="label">Shop address</label>
                        <input id="businessAddress" type="text" value={businessAddress} onChange={e => setBusinessAddress(e.target.value)} required autoComplete="street-address" className="field" />
                    </div>
                    <div>
                        <label htmlFor="email-signup" className="label">Email</label>
                        <input id="email-signup" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" className="field" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <PasswordInput label="Password" id="password-signup" value={password} onChange={e => setPassword(e.target.value)} required placeholder={`At least ${LIMITS.PASSWORD_MIN} characters`} autoComplete="new-password" />
                        <PasswordInput label="Confirm password" id="confirm-password-signup" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required autoComplete="new-password" />
                    </div>
                </fieldset>

                <fieldset className="space-y-4 pt-6 border-t border-border dark:border-slate-700">
                    <legend className="sr-only">Payouts</legend>
                    <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-white">Payouts</p>
                        <p className="hint mt-0.5">Customers see these details and pay you directly.</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="bankName" className="label">Bank</label>
                            <select id="bankName" value={bankName} onChange={e => setBankName(e.target.value)} required className="field">
                                <option value="" disabled>Select a bank</option>
                                {NIGERIAN_BANKS.map(bank => <option key={bank} value={bank}>{bank}</option>)}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="accountNumber" className="label">Account number</label>
                            <input id="accountNumber" type="text" inputMode="numeric" pattern="\d{10}" maxLength={10} value={accountNumber} onChange={e => setAccountNumber(e.target.value.replace(/\D/g, ''))} required className="field font-mono num" />
                        </div>
                    </div>
                    <div>
                        <label htmlFor="accountName" className="label">Account name <span className="font-normal text-slate-400">as your bank shows it</span></label>
                        <input id="accountName" type="text" value={accountName} maxLength={LIMITS.ACCOUNT_NAME_MAX} onChange={e => setAccountName(e.target.value)} className="field" />
                        <p className="hint">Customers check this name before they send money.</p>
                    </div>
                </fieldset>

                <DrawCheckbox
                    checked={acceptTerms}
                    onChange={e => setAcceptTerms(e.target.checked)}
                    label={<span className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
                        I am at least 18, I agree to the <Link to="/terms" target="_blank" className="underline underline-offset-2 text-slate-900 dark:text-white">Terms of Service</Link>, and I have read the <Link to="/privacy" target="_blank" className="underline underline-offset-2 text-slate-900 dark:text-white">Privacy Policy</Link>. I will keep customers' documents confidential.
                    </span>}
                />

                {errorText}

                <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
                    {loading ? 'Creating account…' : 'Create Account'}
                </button>
            </form>
        </div>
    );

    return (
        <div className="min-h-screen grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            {isForgotPasswordModalOpen && <ForgotPasswordModal onClose={() => setIsForgotPasswordModalOpen(false)} />}

            <BrandBand as="aside" fade="edges" intensity={0.45} className="flex flex-col px-6 sm:px-10 py-6 lg:min-h-screen">
                <Link to="/" aria-label="PRINTA home"><LogoNavbar onInk /></Link>
                <div className="my-auto py-10 lg:py-0 max-w-md">
                    <h2 className="text-[32px] sm:text-[44px] leading-[1.08] font-semibold tracking-tight text-white">
                        <BlurText text="Your print shop, on every customer's phone" animateBy="words" delay={50} direction="bottom" />
                    </h2>
                    <ul className="mt-6 space-y-3 text-slate-300">
                        {['Customers send files by scanning your QR code', 'They pay straight into your bank account', 'Every job lands in one queue you can print from'].map((t) => (
                            <li key={t} className="flex items-start gap-3"><span className="mt-1 grid place-items-center w-5 h-5 rounded-full bg-blue-500/20 text-blue-300 shrink-0"><CheckIcon className="w-3 h-3" /></span>{t}</li>
                        ))}
                    </ul>
                    <div className="hidden lg:block mt-12 scale-90 origin-left"><QueuePreview /></div>
                </div>
                <p className="hidden lg:block text-xs text-slate-500">© {new Date().getFullYear()} PRINTA</p>
            </BrandBand>

            <div className="flex flex-col min-h-screen lg:min-h-0">
                <header className="flex items-center justify-between h-16 px-4 sm:px-8">
                    {view === 'initial'
                        ? <Link to="/code" className="btn btn-ghost btn-sm -ml-2"><ArrowLeftIcon className="w-[18px] h-[18px]" /> Customer site</Link>
                        : <button onClick={() => go('initial')} className="btn btn-ghost btn-sm -ml-2"><ArrowLeftIcon className="w-[18px] h-[18px]" /> Back</button>}
                    <ThemeToggleButton />
                </header>
                <main className="flex-grow flex flex-col justify-center items-center px-4 sm:px-8 py-8">
                    {view === 'initial' && renderInitial()}
                    {view === 'signIn' && renderSignIn()}
                    {view === 'signUp' && renderSignUp()}
                </main>
                <Footer />
            </div>
        </div>
    );
};

export default AuthPage;
