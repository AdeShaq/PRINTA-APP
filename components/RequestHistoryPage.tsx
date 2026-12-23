import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ensureCustomerSession, listCustomerReceipts } from '../services/appwrite';
import { CreditCardIcon, SpinnerIcon } from './icons';
import { HistoryLayout, EmptyState, RowList } from './HistoryLayout';

const STATUS: Record<string, { label: string; dot: string }> = {
    requested: { label: 'Waiting for your receipt', dot: 'bg-amber-500' },
    uploaded: { label: 'Receipt sent', dot: 'bg-blue-500' },
    confirmed: { label: 'Confirmed', dot: 'bg-green-500' },
};

const naira = (n: number) => `₦${Number(n).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;

const RequestHistoryPage: React.FC = () => {
    const [requests, setRequests] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                // Row permissions only return payment requests addressed to this browser's session.
                const customerId = await ensureCustomerSession();
                const response = await listCustomerReceipts(customerId);
                setRequests(response.documents);
            } catch (error) {
                console.error('Failed to fetch request history:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchHistory();
    }, []);

    return (
        <HistoryLayout title="Payments" subtitle="Payment requests printers have sent you.">
            {loading ? (
                <p className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400"><SpinnerIcon className="w-4 h-4" /> Loading</p>
            ) : requests.length === 0 ? (
                <EmptyState icon={<CreditCardIcon className="w-5 h-5" />} title="No payment requests" body="When a printer asks you to pay for a remote job, it shows up here." />
            ) : (
                <RowList>
                    {requests.map((request) => {
                        const status = STATUS[request.status] ?? { label: request.status, dot: 'bg-slate-400' };
                        const row = (
                            <div className="flex items-center justify-between gap-3 px-4 h-16">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{request.printerName}</p>
                                    <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                        <span className={`dot ${status.dot}`} />{status.label}
                                        <span aria-hidden="true">·</span>
                                        <span className="num">{new Date(request.$createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</span>
                                    </p>
                                </div>
                                <p className="text-sm font-medium text-slate-900 dark:text-white num shrink-0">{naira(request.amount)}</p>
                            </div>
                        );
                        return (
                            <li key={request.$id}>
                                {request.status === 'requested'
                                    ? <Link to={`/payment/${request.$id}`} className="block hover:bg-surface-hover dark:hover:bg-slate-700/40 transition-colors">{row}</Link>
                                    : row}
                            </li>
                        );
                    })}
                </RowList>
            )}
        </HistoryLayout>
    );
};

export default RequestHistoryPage;
