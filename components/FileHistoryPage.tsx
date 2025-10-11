import React from 'react';
import { getFileHistory, FileHistoryEntry } from '../services/history';
import { HistoryIcon, ArrowLeftIcon } from './icons';
import { useNavigate } from 'react-router-dom';
import PillNav from './PillNav';
import Footer from './Footer';
import { useLocation } from 'react-router-dom';

const FileHistoryPage: React.FC = () => {
    const history = getFileHistory();
    const navigate = useNavigate();
    const location = useLocation();
    const { printerId } = location.state || {};

    const getFileIcon = (fileType: string) => {
        if (fileType.startsWith('image/')) return '🖼️';
        if (fileType === 'application/pdf') return '📄';
        if (fileType.includes('document')) return '📝';
        return '📁';
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col">
             <header className="bg-white dark:bg-slate-800/50 backdrop-blur-lg sticky top-0 z-10 shadow-sm">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        <button onClick={() => navigate(-1)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700">
                            <ArrowLeftIcon className="w-6 h-6 text-slate-600 dark:text-slate-300" />
                        </button>
                        <h1 className="text-xl font-bold text-slate-800 dark:text-slate-200">File History</h1>
                        <div className="w-10"></div>
                    </div>
                </div>
            </header>

            <main className="flex-grow max-w-4xl mx-auto p-4 sm:p-6 lg:p-8 w-full">
                {history.length === 0 ? (
                    <div className="text-center py-16">
                        <HistoryIcon className="w-20 h-20 text-slate-300 dark:text-slate-600 mx-auto" />
                        <h2 className="mt-6 text-2xl font-semibold text-slate-800 dark:text-slate-200">No Files Sent</h2>
                        <p className="mt-2 text-slate-500 dark:text-slate-400">Your sent file history will appear here.</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {history.map((entry, index) => (
                            <div key={index} className="bg-white dark:bg-slate-800 rounded-xl shadow-md overflow-hidden transform hover:scale-[1.02] transition-transform duration-300">
                                <div className="p-5 flex items-center gap-5">
                                    <div className="flex-shrink-0 text-3xl">
                                        {getFileIcon(entry.fileType)}
                                    </div>
                                    <div className="flex-grow">
                                        <p className="font-bold text-slate-800 dark:text-slate-100 truncate" title={entry.fileName}>
                                            {entry.fileName}
                                        </p>
                                        <p className="text-sm text-slate-500 dark:text-slate-400">
                                            Sent to <span className="font-medium text-slate-600 dark:text-slate-300">{entry.printerName}</span>
                                        </p>
                                    </div>
                                    <div className="text-right text-sm text-slate-400 dark:text-slate-500 flex-shrink-0">
                                        <p>{new Date(entry.sentAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</p>
                                        <p>{new Date(entry.sentAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </main>
            <PillNav printerId={printerId} />
            <Footer />
        </div>
    );
};

export default FileHistoryPage;