import React from 'react';
import { Link } from 'react-router-dom';
import { getScannedPrinters } from '../services/history';
import { HistoryIcon, ArrowRightIcon } from './icons';
import { HistoryLayout, EmptyState, RowList } from './HistoryLayout';

const ScannedHistoryPage: React.FC = () => {
    const history = getScannedPrinters();

    return (
        <HistoryLayout title="Printers" subtitle="Print shops you've opened on this device.">
            {history.length === 0 ? (
                <EmptyState icon={<HistoryIcon className="w-5 h-5" />} title="No printers yet" body="Scan a printer's QR code or enter its code to see it here." />
            ) : (
                <RowList>
                    {history.map((entry) => (
                        <li key={entry.id}>
                            <Link to={`/p/${entry.id}`} className="flex items-center justify-between gap-3 px-4 h-16 hover:bg-surface-hover dark:hover:bg-slate-700/40 transition-colors">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{entry.name}</p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 num">Opened {new Date(entry.scannedAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                                </div>
                                <ArrowRightIcon className="w-4 h-4 shrink-0 text-slate-400" />
                            </Link>
                        </li>
                    ))}
                </RowList>
            )}
        </HistoryLayout>
    );
};

export default ScannedHistoryPage;
