import React from 'react';
import { getFileHistory } from '../services/history';
import { FileTextIcon } from './icons';
import { HistoryLayout, EmptyState, RowList } from './HistoryLayout';

const FileHistoryPage: React.FC = () => {
    const history = getFileHistory();
    const ext = (name: string) => (name.split('.').pop() || '').slice(0, 4).toUpperCase();

    return (
        <HistoryLayout title="Files you sent" subtitle="Kept on this device only. Printers delete files 24 hours after upload.">
            {history.length === 0 ? (
                <EmptyState icon={<FileTextIcon className="w-5 h-5" />} title="No files yet" body="Files you send to a printer show up here." />
            ) : (
                <RowList>
                    {history.map((entry, index) => (
                        <li key={index} className="flex items-center gap-3 px-4 h-16">
                            <span className="grid place-items-center w-8 h-10 shrink-0 rounded-[4px] border border-border bg-surface-raised text-[8px] font-mono font-medium text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400" aria-hidden="true">{ext(entry.fileName)}</span>
                            <div className="min-w-0 flex-grow">
                                <p className="text-sm font-medium text-slate-900 dark:text-white truncate" title={entry.fileName}>{entry.fileName}</p>
                                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{entry.printerName}</p>
                            </div>
                            <time className="text-xs text-slate-500 dark:text-slate-400 text-right shrink-0 num" dateTime={new Date(entry.sentAt).toISOString()}>
                                {new Date(entry.sentAt).toLocaleDateString('en-NG', { month: 'short', day: 'numeric' })}<br />
                                {new Date(entry.sentAt).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}
                            </time>
                        </li>
                    ))}
                </RowList>
            )}
        </HistoryLayout>
    );
};

export default FileHistoryPage;
