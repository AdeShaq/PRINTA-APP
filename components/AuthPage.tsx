import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import type { Printer } from '../types';
import { LogoFull } from './Logo';
import Footer from './Footer';
import { EyeIcon, EyeOffIcon } from './icons';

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

const AuthPage: React.FC = () => {
    const [view, setView] = useState<'initial' | 'signIn' | 'signUp'>('initial');
    const { signIn, signUp } = useAuth();
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    // Form state
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [fullName, setFullName] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [businessAddress, setBusinessAddress] = useState('');
    const [address, setAddress] = useState('');
    const [bankName, setBankName] = useState('');
    const [accountNumber, setAccountNumber] = useState('');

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
        if (password.length < 8) {
            setError("Password should be at least 8 characters.");
            return;
        }
        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }
        setLoading(true);
        try {
            const printerData: Omit<Printer, 'uid' | 'email'> = {
                fullName, phoneNumber, businessAddress, address, bankName, accountNumber
            };
            await signUp(printerData, email, password);
            // Router will handle navigation
        } catch (err: any)
        {
            setError(err.message || 'Failed to create account.');
        } finally {
            setLoading(false);
        }
    };

    const commonInputClass = "mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm";
    const passwordInputClass = "block w-full pl-3 pr-10 py-2 bg-white border border-gray-300 rounded-md shadow-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm";


    const renderInitial = () => (
        <div className="w-full max-w-md space-y-8 text-center">
            <LogoFull className="w-full" />
            <div className="text-lg text-slate-600">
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
                    className="w-full flex justify-center py-3 px-4 border border-slate-300 rounded-md shadow-sm text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                    Sign In
                </button>
            </div>
        </div>
    );

    const renderSignIn = () => (
        <div className="w-full max-w-sm space-y-6 bg-white p-8 rounded-lg shadow-lg">
            <div className="text-center">
                <h2 className="text-3xl font-bold text-slate-800">Welcome Back</h2>
                <p className="mt-2 text-sm text-slate-600">
                    Or <button onClick={() => setView('signUp')} className="font-medium text-blue-600 hover:text-blue-500">create a new account</button>
                </p>
            </div>
            <form onSubmit={handleSignIn} className="space-y-6">
                <div>
                    <label htmlFor="email-signin" className="block text-sm font-medium text-gray-700">Email address</label>
                    <input id="email-signin" type="email" value={email} onChange={e => setEmail(e.target.value)} required className={commonInputClass} />
                </div>
                <div>
                    <label htmlFor="password-signin" className="block text-sm font-medium text-gray-700">Password</label>
                    <div className="relative mt-1">
                        <input id="password-signin" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required className={passwordInputClass} />
                         <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600">
                            {showPassword ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                        </button>
                    </div>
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
        <div className="w-full max-w-md space-y-6 bg-white p-8 rounded-lg shadow-lg">
            <div className="text-center">
                <h2 className="text-3xl font-bold text-slate-800">Create your Account</h2>
                <p className="mt-2 text-sm text-slate-600">
                    Already have an account? <button onClick={() => setView('signIn')} className="font-medium text-blue-600 hover:text-blue-500">Sign in</button>
                </p>
            </div>
            <form onSubmit={handleSignUp} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="fullName" className="block text-sm font-medium text-gray-700">Full Name</label>
                        <input id="fullName" type="text" value={fullName} onChange={e => setFullName(e.target.value)} required className={commonInputClass} />
                    </div>
                    <div>
                        <label htmlFor="phoneNumber" className="block text-sm font-medium text-gray-700">Phone Number</label>
                        <input id="phoneNumber" type="tel" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} required className={commonInputClass} />
                    </div>
                </div>
                <div>
                    <label htmlFor="email-signup" className="block text-sm font-medium text-gray-700">Email Address</label>
                    <input id="email-signup" type="email" value={email} onChange={e => setEmail(e.target.value)} required className={commonInputClass} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="password-signup" className="block text-sm font-medium text-gray-700">Password</label>
                         <div className="relative mt-1">
                            <input id="password-signup" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required className={passwordInputClass} placeholder="Min. 8 characters"/>
                            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600">
                                {showPassword ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                            </button>
                        </div>
                    </div>
                    <div>
                        <label htmlFor="confirm-password-signup" className="block text-sm font-medium text-gray-700">Confirm Password</label>
                        <div className="relative mt-1">
                            <input id="confirm-password-signup" type={showConfirmPassword ? 'text' : 'password'} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required className={passwordInputClass} />
                             <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600">
                                {showConfirmPassword ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                            </button>
                        </div>
                    </div>
                </div>
                <div>
                    <label htmlFor="businessAddress" className="block text-sm font-medium text-gray-700">Business Address</label>
                    <input id="businessAddress" type="text" value={businessAddress} onChange={e => setBusinessAddress(e.target.value)} required className={commonInputClass} />
                </div>
                <div>
                    <label htmlFor="address" className="block text-sm font-medium text-gray-700">Address</label>
                    <input id="address" type="text" value={address} onChange={e => setAddress(e.target.value)} required className={commonInputClass} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="bankName" className="block text-sm font-medium text-gray-700">Bank Name</label>
                        <input id="bankName" type="text" value={bankName} onChange={e => setBankName(e.target.value)} required className={commonInputClass} />
                    </div>
                    <div>
                        <label htmlFor="accountNumber" className="block text-sm font-medium text-gray-700">Account Number</label>
                        <input id="accountNumber" type="text" pattern="\d*" value={accountNumber} onChange={e => setAccountNumber(e.target.value)} required className={commonInputClass} />
                    </div>
                </div>

                {error && <p className="text-sm text-red-600 text-center">{error}</p>}

                <div>
                    <button type="submit" disabled={loading} className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400">
                        {loading ? 'Creating Account...' : 'Create Account'}
                    </button>
                </div>
            </form>
        </div>
    );

    return (
        <div className="min-h-screen bg-slate-100 flex flex-col">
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