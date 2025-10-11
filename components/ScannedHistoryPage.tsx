import React from 'react';
import { getScannedPrinters, ScannedPrinterEntry } from '../services/history';
import { HistoryIcon, ArrowLeftIcon, ArrowRightIcon } from './icons';
import { Link, useNavigate } from 'react-router-dom';
import PillNav from './PillNav';
import Footer from './Footer';
import { useLocation } from 'react-router-dom';

const ScannedHistoryPage: React.FC = () => {
    const history = getScannedPrinters();
    const navigate = useNavigate();
    const location = useLocation();
    const { printerId } = location.state || {};

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col">
            <header className="bg-white dark:bg-slate-800/50 backdrop-blur-lg sticky top-0 z-10 shadow-sm">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        <button onClick={() => navigate(-1)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700">
                            <ArrowLeftIcon className="w-6 h-6 text-slate-600 dark:text-slate-300" />
                        </button>
                        <h1 className="text-xl font-bold text-slate-800 dark:text-slate-200">Scanned History</h1>
                        <div className="w-10"></div>
                    </div>
                </div>
            </header>

            <main className="flex-grow max-w-4xl mx-auto p-4 sm:p-6 lg:p-8 w-full">
                {history.length === 0 ? (
                    <div className="text-center py-16">
                        <HistoryIcon className="w-20 h-20 text-slate-300 dark:text-slate-600 mx-auto" />
                        <h2 className="mt-6 text-2xl font-semibold text-slate-800 dark:text-slate-200">No Scanned Printers</h2>
                        <p className="mt-2 text-slate-500 dark:text-slate-400">Printers you scan will appear here.</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {history.map((entry) => (
                            <Link
                                to={`/p/${entry.id}`}
                                key={entry.id}
                                className="block bg-white dark:bg-slate-800 rounded-xl shadow-md overflow-hidden transform hover:scale-[1.02] transition-transform duration-300"
                            >
                                <div className="p-5 flex items-center justify-between">
                                    <div>
                                        <p className="font-bold text-blue-600 dark:text-blue-400 text-lg">{entry.name}</p>
                                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                                            Last scanned: {new Date(entry.scannedAt).toLocaleDateString()}
                                        </p>
                                    </div>
                                    <ArrowRightIcon className="w-6 h-6 text-slate-400 dark:text-slate-500" />
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </main>
            <PillNav printerId={printerId} />
            <Footer />
        </div>
    );
};

export default ScannedHistoryPage;