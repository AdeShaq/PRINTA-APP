import React, { useState, useEffect } from 'react';
import { getFileHistory, FileHistoryEntry } from '../services/history';
import { FileTextIcon } from './icons';

const FileHistory: React.FC = () => {
    const [history, setHistory] = useState<FileHistoryEntry[]>([]);

    useEffect(() => {
        setHistory(getFileHistory());
    }, []);

    if (history.length === 0) {
        return (
            <div className="text-center p-8 text-slate-500">
                <FileTextIcon className="w-12 h-12 mx-auto text-slate-400" />
                <h3 className="mt-2 text-lg font-semibold">No File History</h3>
                <p className="mt-1 text-sm">Files you send will appear here.</p>
            </div>
        );
    }

    return (
        <div className="space-y-4 p-4">
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">File History</h2>
            {history.map((entry, index) => (
                <div key={index} className="p-3 bg-slate-50 dark:bg-slate-700/50 rounded-md">
                    <p className="font-medium text-slate-800 dark:text-slate-200 truncate" title={entry.fileName}>
                        {entry.fileName}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                        To: {entry.printerName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-500 mt-1">
                        {new Date(entry.sentAt).toLocaleString()}
                    </p>
                </div>
            ))}
        </div>
    );
};

export default FileHistory;