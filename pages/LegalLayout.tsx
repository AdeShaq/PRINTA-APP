import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../components/Footer';
import { LogoNavbar } from '../components/Logo';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { LEGAL, legalPlaceholdersRemaining } from '../services/legal';

const LegalLayout: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
    const missing = legalPlaceholdersRemaining();
    useEffect(() => {
        document.title = `${title} · PRINTA`;
        window.scrollTo(0, 0);
        return () => { document.title = 'PRINTA'; };
    }, [title]);

    return (
        <div className="min-h-screen flex flex-col">
            <header className="border-b border-slate-200 dark:border-slate-800">
                <div className="max-w-3xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
                    <Link to="/" aria-label="PRINTA home"><LogoNavbar /></Link>
                    <nav className="flex items-center gap-1 text-sm" aria-label="Legal">
                        <Link to="/terms" className="btn btn-ghost btn-sm">Terms</Link>
                        <Link to="/privacy" className="btn btn-ghost btn-sm">Privacy</Link>
                        <ThemeToggleButton />
                    </nav>
                </div>
            </header>
            <main className="flex-grow">
                <article className="legal max-w-3xl mx-auto px-4 sm:px-8 py-10">
                    {missing.length > 0 && (
                        <p role="note" className="mb-6 text-sm text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                            Draft: some business details below have not been provided yet and are marked "to be provided".
                        </p>
                    )}
                    <h1 className="text-[32px] leading-tight font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h1>
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Effective date: {LEGAL.effectiveDate}</p>
                    {children}
                </article>
            </main>
            <Footer />
        </div>
    );
};

export default LegalLayout;
