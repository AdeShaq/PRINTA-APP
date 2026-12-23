import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../components/Footer';
import { LogoNavbar } from '../components/Logo';
import { LEGAL, legalPlaceholdersRemaining } from '../services/legal';

const LegalLayout: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
    const missing = legalPlaceholdersRemaining();
    useEffect(() => {
        document.title = `${title} · PRINTA`;
        window.scrollTo(0, 0);
        return () => { document.title = 'PRINTA'; };
    }, [title]);

    return (
        <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex flex-col">
            <header className="bg-white dark:bg-slate-800 shadow-sm">
                <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between">
                    <Link to="/" aria-label="PRINTA home"><LogoNavbar className="h-8 w-auto" /></Link>
                    <nav className="flex gap-4 text-sm">
                        <Link to="/terms" className="text-slate-600 dark:text-slate-300 hover:text-slate-900">Terms</Link>
                        <Link to="/privacy" className="text-slate-600 dark:text-slate-300 hover:text-slate-900">Privacy</Link>
                    </nav>
                </div>
            </header>
            <main className="flex-grow">
                <article className="legal max-w-3xl mx-auto bg-white dark:bg-slate-800 my-6 sm:my-10 p-6 sm:p-10 rounded-xl shadow">
                    {missing.length > 0 && (
                        <p role="note" className="mb-6 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded p-3">
                            Draft: some business details below have not been provided yet and are marked "to be provided".
                        </p>
                    )}
                    <h1 className="text-3xl font-semibold text-slate-900 dark:text-white">{title}</h1>
                    <p className="mt-2 text-sm text-slate-500">Effective date: {LEGAL.effectiveDate}</p>
                    {children}
                </article>
            </main>
            <Footer />
        </div>
    );
};

export default LegalLayout;
