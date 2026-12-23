import React from 'react';
import { Link } from 'react-router-dom';
import { LEGAL } from '../services/legal';

const Footer: React.FC<{ onInk?: boolean }> = ({ onInk }) => {
    return (
        <footer className={`no-print border-t ${onInk ? 'border-ink-line bg-ink text-slate-400' : 'border-slate-200 dark:border-slate-800'}`}>
            {/* Right padding keeps the links clear of the floating support button. */}
            <div className={`max-w-7xl mx-auto h-auto py-4 px-4 sm:px-8 sm:pr-24 flex flex-col sm:flex-row items-center justify-between gap-2 text-[13px] ${onInk ? '' : 'text-slate-500 dark:text-slate-400'}`}>
                <p>© {new Date().getFullYear()} {LEGAL.copyrightHolder}</p>
                <nav className="flex gap-4" aria-label="Legal">
                    <Link to="/terms" className={`transition-colors ${onInk ? 'hover:text-white' : 'hover:text-slate-900 dark:hover:text-white'}`}>Terms</Link>
                    <Link to="/privacy" className={`transition-colors ${onInk ? 'hover:text-white' : 'hover:text-slate-900 dark:hover:text-white'}`}>Privacy</Link>
                </nav>
            </div>
        </footer>
    );
};

export default Footer;
