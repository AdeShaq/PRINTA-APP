import React from 'react';
import { Link } from 'react-router-dom';
import { LEGAL } from '../services/legal';

const Footer: React.FC = () => {
    return (
        <footer className="bg-white dark:bg-slate-800 border-t border-gray-200 dark:border-slate-700 no-print">
            <div className="max-w-7xl mx-auto py-4 px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-2 text-sm text-gray-500 dark:text-gray-400">
                <p>© {new Date().getFullYear()} {LEGAL.copyrightHolder}. All Rights Reserved.</p>
                <nav className="flex gap-4" aria-label="Legal">
                    <Link to="/terms" className="hover:text-gray-700 dark:hover:text-gray-200 hover:underline">Terms</Link>
                    <Link to="/privacy" className="hover:text-gray-700 dark:hover:text-gray-200 hover:underline">Privacy</Link>
                </nav>
            </div>
        </footer>
    );
};

export default Footer;
