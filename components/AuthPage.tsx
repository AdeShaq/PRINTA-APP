import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import type { Printer } from '../types';
import { LogoFull } from './Logo';
import PitchCarousel from './PitchCarousel';
import { ThemeToggle } from './ThemeToggle';

const AuthPage: React.FC = () => {
  const [view, setView] = useState<'initial' | 'signIn' | 'signUp'>('initial');
  const { signIn, signUp } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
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
    if (password.length < 6) {
        setError("Password should be at least 6 characters.");
        return;
    }
    setLoading(true);
    try {
      const printerData: Omit<Printer, 'uid' | 'email'> = {
        fullName, phoneNumber, businessAddress, bankName, accountNumber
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

  const commonInputClass = "mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm text-gray-900 dark:text-slate-200 placeholder-gray-400 dark:placeholder-slate-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm";

  const renderInitial = () => (
    <div className="w-full max-w-sm space-y-8 text-center">
      <LogoFull className="w-full" />
      <div className="h-10 flex items-center justify-center">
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
          className="w-full flex justify-center py-3 px-4 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          Sign In
        </button>
      </div>
    </div>
  );

  const renderSignIn = () => (
    <div className="w-full max-w-sm space-y-6 bg-white dark:bg-slate-800 p-8 rounded-lg shadow-lg">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Welcome Back</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Or <button onClick={() => setView('signUp')} className="font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300">create a new account</button>
        </p>
      </div>
      <form onSubmit={handleSignIn} className="space-y-6">
        <div>
          <label htmlFor="email-signin" className="block text-sm font-medium text-gray-700 dark:text-slate-300">Email address</label>
          <input id="email-signin" type="email" value={email} onChange={e => setEmail(e.target.value)} required className={commonInputClass} />
        </div>
        <div>
          <label htmlFor="password-signin" className="block text-sm font-medium text-gray-700 dark:text-slate-300">Password</label>
          <input id="password-signin" type="password" value={password} onChange={e => setPassword(e.target.value)} required className={commonInputClass} />
        </div>
        {error && <p className="text-sm text-red-600 dark:text-red-300">{error}</p>}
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
            <h2 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Create your Account</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Already have an account? <button onClick={() => setView('signIn')} className="font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300">Sign in</button>
            </p>
        </div>
        <form onSubmit={handleSignUp} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Full Name</label>
                    <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} required className={commonInputClass} />
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Phone Number</label>
                    <input type="tel" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} required className={commonInputClass} />
                </div>
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Email Address</label>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} required className={commonInputClass} />
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Password</label>
                <input type="password" value={password} onChange={e => setPassword(e.target.value)} required className={commonInputClass} placeholder="Min. 6 characters"/>
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Business Address</label>
                <input type="text" value={businessAddress} onChange={e => setBusinessAddress(e.target.value)} required className={commonInputClass} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Bank Name</label>
                    <input type="text" value={bankName} onChange={e => setBankName(e.target.value)} required className={commonInputClass} />
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Account Number</label>
                    <input type="text" pattern="\d*" value={accountNumber} onChange={e => setAccountNumber(e.target.value)} required className={commonInputClass} />
                </div>
            </div>
            
            {error && <p className="text-sm text-red-600 dark:text-red-300">{error}</p>}
            
            <div>
                <button type="submit" disabled={loading} className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400">
                    {loading ? 'Creating Account...' : 'Create Account'}
                </button>
            </div>
        </form>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center items-center p-4 relative">
        <div className="absolute top-4 right-4">
            <ThemeToggle />
        </div>
        {view === 'initial' && renderInitial()}
        {view === 'signIn' && renderSignIn()}
        {view === 'signUp' && renderSignUp()}
    </div>
  );
};

export default AuthPage;