import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogoFull } from './Logo';
import Footer from './Footer';
import PillNav from './PillNav';
import { getPrinterByCode } from '../services/appwrite';

const CodeEntryPage: React.FC = () => {
    const [code, setCode] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!code.trim()) {
            setError('Please enter a printer code.');
            return;
        }

        setLoading(true);

        try {
            const printer = await getPrinterByCode(code.toUpperCase());
            if (printer) {
                // The URL for CustomerPage uses the printer's UID, not the document ID
                navigate(`/p/${printer.uid}`);
            } else {
                setError('Invalid code. Please check the code and try again.');
            }
        } catch (err) {
            setError('An error occurred while looking up the code. Please try again later.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex flex-col">
            <main className="flex-grow flex flex-col justify-center items-center p-4">
                <div className="w-full max-w-sm space-y-6 bg-white dark:bg-slate-800 p-8 rounded-lg shadow-lg text-center">
                    <div className="inline-block">
                        <LogoFull className="w-48" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-200">Enter Printer Code</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                        Please enter the unique code provided by your printer to begin.
                    </p>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label htmlFor="printerCode" className="sr-only">Printer Code</label>
                            <input
                                id="printerCode"
                                type="text"
                                value={code}
                                onChange={e => setCode(e.target.value.toUpperCase())}
                                placeholder="e.g., PRNTA-ABC123"
                                required
                                className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm text-center tracking-wider font-mono"
                            />
                        </div>
                        {error && <p className="text-sm text-red-600">{error}</p>}
                        <div>
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400"
                            >
                                {loading ? 'Finding...' : 'Find Printer'}
                            </button>
                        </div>
                    </form>
                </div>
            </main>
            <PillNav showProfile={false} />
            <Footer />
        </div>
    );
};

export default CodeEntryPage;