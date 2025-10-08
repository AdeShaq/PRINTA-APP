import React, { useState, useEffect } from 'react';
import { getScannedPrinters, ScannedPrinterEntry } from '../services/history';
import { HistoryIcon } from './icons';
import { Link } from 'react-router-dom';

const ScannedHistory: React.FC = () => {
    const [history, setHistory] = useState<ScannedPrinterEntry[]>([]);

    useEffect(() => {
        setHistory(getScannedPrinters());
    }, []);

    if (history.length === 0) {
        return (
            <div className="text-center p-8 text-slate-500">
                <HistoryIcon className="w-12 h-12 mx-auto text-slate-400" />
                <h3 className="mt-2 text-lg font-semibold">No Scanned History</h3>
                <p className="mt-1 text-sm">Printers you scan will appear here.</p>
            </div>
        );
    }

    return (
        <div className="space-y-4 p-4">
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">Scanned Printers</h2>
            {history.map((entry) => (
                <Link
                    to={`/p/${entry.id}`}
                    key={entry.id}
                    className="block p-3 bg-slate-50 dark:bg-slate-700/50 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                    <p className="font-medium text-blue-600 dark:text-blue-400">{entry.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-500 mt-1">
                        Scanned on: {new Date(entry.scannedAt).toLocaleDateString()}
                    </p>
                </Link>
            ))}
        </div>
    );
};

export default ScannedHistory;