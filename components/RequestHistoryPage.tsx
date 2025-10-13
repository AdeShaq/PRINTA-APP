import React, { useState, useEffect } from 'react';
import { databases } from '../services/appwrite';
import { getCustomerId } from '../services/history';
import { Query } from 'appwrite';
import { HistoryIcon, ArrowLeftIcon } from './icons';
import { useNavigate } from 'react-router-dom';
import PillNav from './PillNav';
import Footer from './Footer';
import { useLocation } from 'react-router-dom';

const RequestHistoryPage: React.FC = () => {
    const [requests, setRequests] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();
    const location = useLocation();
    const { printerId } = location.state || {};
    const customerId = getCustomerId();

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                const response = await databases.listDocuments(
                    '68bdcbba00286717ec0c', // Your database ID
                    'receipts', // Your receipts collection ID
                    [Query.equal('customerId', customerId)]
                );
                setRequests(response.documents);
            } catch (error) {
                console.error('Failed to fetch request history:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchHistory();
    }, [customerId]);

    const getStatusChip = (status: string) => {
        switch (status) {
            case 'requested':
                return <span className="px-2 py-1 text-xs font-medium text-yellow-800 bg-yellow-100 rounded-full">Requested</span>;
            case 'uploaded':
                return <span className="px-2 py-1 text-xs font-medium text-blue-800 bg-blue-100 rounded-full">Receipt Uploaded</span>;
            case 'confirmed':
                return <span className="px-2 py-1 text-xs font-medium text-green-800 bg-green-100 rounded-full">Confirmed</span>;
            default:
                return null;
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col">
            <header className="bg-white dark:bg-slate-800/50 backdrop-blur-lg sticky top-0 z-10 shadow-sm">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        <button onClick={() => navigate(-1)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700">
                            <ArrowLeftIcon className="w-6 h-6 text-slate-600 dark:text-slate-300" />
                        </button>
                        <h1 className="text-xl font-bold text-slate-800 dark:text-slate-200">Request History</h1>
                        <div className="w-10"></div>
                    </div>
                </div>
            </header>
            <main className="flex-grow max-w-4xl mx-auto p-4 sm:p-6 lg:p-8 w-full">
                {loading ? (
                    <p>Loading history...</p>
                ) : requests.length === 0 ? (
                    <div className="text-center py-16">
                        <HistoryIcon className="w-20 h-20 text-slate-300 dark:text-slate-600 mx-auto" />
                        <h2 className="mt-6 text-2xl font-semibold text-slate-800 dark:text-slate-200">No Payment Requests</h2>
                        <p className="mt-2 text-slate-500 dark:text-slate-400">Your payment request history will appear here.</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {requests.map((request) => (
                            <div key={request.$id} className="bg-white dark:bg-slate-800 rounded-xl shadow-md p-5">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="font-bold text-slate-800 dark:text-slate-100">
                                            {request.printerName}
                                        </p>
                                        <p className="text-sm text-slate-500 dark:text-slate-400">
                                            Amount: {request.amount} NGN
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs text-slate-400 dark:text-slate-500">
                                            {new Date(request.$createdAt).toLocaleString()}
                                        </p>
                                        {getStatusChip(request.status)}
                                        {request.confirmedAt && (
                                            <p className="text-xs text-green-500">
                                                Confirmed: {new Date(request.confirmedAt).toLocaleDateString()}
                                            </p>
                                        )}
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

export default RequestHistoryPage;