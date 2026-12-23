import React from 'react';
import { Link } from 'react-router-dom';
import { LEGAL } from '../services/legal';

const Footer: React.FC = () => {
    return (
        <footer className="border-t border-slate-200 dark:border-slate-800 no-print">
            {/* Right padding keeps the links clear of the floating support button. */}
            <div className="max-w-7xl mx-auto h-auto py-4 px-4 sm:px-8 sm:pr-24 flex flex-col sm:flex-row items-center justify-between gap-2 text-[13px] text-slate-500 dark:text-slate-400">
                <p>© {new Date().getFullYear()} {LEGAL.copyrightHolder}</p>
                <nav className="flex gap-4" aria-label="Legal">
                    <Link to="/terms" className="hover:text-slate-900 dark:hover:text-white transition-colors">Terms</Link>
                    <Link to="/privacy" className="hover:text-slate-900 dark:hover:text-white transition-colors">Privacy</Link>
                </nav>
            </div>
        </footer>
    );
};

export default Footer;
