import React from 'react';
import { Link } from 'react-router-dom';
import { LEGAL } from '../services/legal';

const Footer: React.FC = () => (
    <footer className="bg-white no-print">
        <div className="max-w-7xl mx-auto py-4 px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-gray-500">
            <p>© {new Date().getFullYear()} {LEGAL.copyrightHolder}. All rights reserved.</p>
            <nav className="flex gap-4" aria-label="Legal">
                <Link to="/terms" className="hover:text-gray-700 underline-offset-2 hover:underline">Terms</Link>
                <Link to="/privacy" className="hover:text-gray-700 underline-offset-2 hover:underline">Privacy</Link>
            </nav>
        </div>
    </footer>
);

export default Footer;
