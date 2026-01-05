import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogoFull } from './Logo';
import Footer from './Footer';
import PillNav from './PillNav';
import { getPrinterByCode } from '../services/appwrite';
import { ArrowRightIcon } from './icons';

const CodeEntryPage: React.FC = () => {
    const [code, setCode] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!code.trim()) {
            setError('A printer code is required.');
            return;
        }

        setLoading(true);

        try {
            const fullCode = `PRNTA-${code.trim().toUpperCase()}`;
            const printer = await getPrinterByCode(fullCode);
            if (printer) {
                navigate(`/p/${printer.uid}`);
            } else {
                setError('Invalid code. Please check the code and try again.');
            }
        } catch (err) {
            setError('An error occurred. Please try again later.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col">
            <main className="flex-grow flex flex-col justify-center items-center p-4">
                <div className="w-full max-w-md text-center">
                    <div className="relative inline-block px-8 py-6 bg-white dark:bg-slate-800 rounded-full shadow-2xl mb-8">
                        <div className="absolute inset-0 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full opacity-10 dark:opacity-20"></div>
                        <LogoFull className="w-40" />
                    </div>

                    <h1 className="text-4xl font-bold text-slate-800 dark:text-white tracking-tight">Instant Printing, Anywhere</h1>
                    <p className="mt-4 text-lg text-slate-600 dark:text-slate-400 max-w-sm mx-auto">
                        Enter your printer's unique code to get started.
                    </p>

                    <form onSubmit={handleSubmit} className="mt-8 max-w-sm mx-auto">
                        <div className="relative">
                            <input
                                id="printerCode"
                                type="text"
                                value={code}
                                onChange={e => setCode(e.target.value.toUpperCase())}
                                placeholder="XXXXXX"
                                required
                                maxLength={6}
                                className="block w-full pl-4 pr-16 py-4 bg-white dark:bg-slate-800/50 border-2 border-slate-300 dark:border-slate-700 rounded-full shadow-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent sm:text-lg text-center tracking-widest font-mono"
                            />
                            <button
                                type="submit"
                                disabled={loading}
                                className="absolute inset-y-1 right-1 flex items-center justify-center w-12 h-12 rounded-full bg-blue-600 text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400 transition-transform transform hover:scale-105"
                                aria-label="Find Printer"
                            >
                                <ArrowRightIcon className="w-6 h-6" />
                            </button>
                        </div>
                        {error && <p className="mt-3 text-sm text-red-600 animate-pulse">{error}</p>}
                    </form>
                </div>

                <div className="mt-12 text-center bg-transparent w-full">
                    <p className="text-sm italic font-medium text-slate-900 dark:text-white inline-block mr-2">
                        Or are you a printer?
                    </p>
                    <button
                        onClick={() => navigate('/auth')}
                        className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-semibold italic hover:underline"
                    >
                        Sign in
                    </button>
                </div>
            </main>
            <PillNav />
            <Footer />
        </div>
    );
};

export default CodeEntryPage;