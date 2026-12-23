import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeftIcon } from './icons';
import PillNav from './PillNav';
import Footer from './Footer';
import ThemeToggleButton from './ThemeToggleButton';
import BrandBand from './BrandBand';

/** Shared frame for the customer's Files, Printers and Payments pages. */
export const HistoryLayout: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({ title, subtitle, children }) => {
    const navigate = useNavigate();
    const { printerId } = (useLocation().state || {}) as { printerId?: string };
    return (
        <div className="min-h-screen flex flex-col">
            <BrandBand as="header" fade="bottom" intensity={0.35}>
                <div className="flex items-center justify-between h-16 px-4 sm:px-8">
                    <button onClick={() => navigate(-1)} className="btn btn-sm btn-on-ink"><ArrowLeftIcon className="w-4 h-4" /> Back</button>
                    <ThemeToggleButton onInk />
                </div>
                <div className="w-full max-w-2xl mx-auto px-4 sm:px-8 pt-4 pb-24">
                    <h1 className="text-[32px] sm:text-[40px] leading-tight font-semibold tracking-tight text-white">{title}</h1>
                    <p className="mt-2 text-slate-300">{subtitle}</p>
                </div>
            </BrandBand>
            <main className="flex-grow w-full max-w-2xl mx-auto px-4 sm:px-8 pb-8 -mt-16 relative animate-enter">
                {children}
            </main>
            <PillNav printerId={printerId} />
            <Footer />
        </div>
    );
};

export const EmptyState: React.FC<{ icon: React.ReactNode; title: string; body: string }> = ({ icon, title, body }) => (
    <div className="card px-6 py-12 text-center shadow-xl shadow-slate-900/5">
        <div className="mx-auto w-10 h-10 grid place-items-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-700">{icon}</div>
        <h2 className="mt-4 text-base font-medium text-slate-900 dark:text-white">{title}</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{body}</p>
    </div>
);

/** A list of rows inside one card, separated by hairlines. */
export const RowList: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <ul className="card shadow-xl shadow-slate-900/5 divide-y divide-slate-100 dark:divide-slate-700/70 overflow-hidden">{children}</ul>
);
