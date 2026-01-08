import React, { useEffect, useState } from 'react';
import { useAdmin } from '../../contexts/AdminContext';
import { getAllPrinters, togglePrinterStatus } from '../../services/admin';
import { Printer } from '../../types';
import { SpinnerIcon, SearchIcon, CheckCircleIcon, AlertTriangleIcon, UserIcon } from '../../components/icons';
import toast from 'react-hot-toast';
import { playNotificationSound } from '../../utils/sound';

// Extending Printer type to include the status field we are adding dynamically
interface AdminPrinter extends Printer {
    $id: string; // Appwrite ID
    status?: 'pending' | 'verified' | 'suspended';
    $createdAt: string;
}

const VendorManager: React.FC = () => {
    const { admin } = useAdmin();
    const [printers, setPrinters] = useState<AdminPrinter[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(0);
    const [total, setTotal] = useState(0);

    const [confirmation, setConfirmation] = useState<{ printer: AdminPrinter; action: 'verify' | 'suspend' | 'unsuspend' } | null>(null);
    const [processingId, setProcessingId] = useState<string | null>(null);

    const loadPrinters = async () => {
        setLoading(true);
        try {
            const response = await getAllPrinters(50, page * 50, search);
            setPrinters(response.documents as unknown as AdminPrinter[]);
            setTotal(response.total);
        } catch (error) {
            console.error(error);
            toast.error("Failed to load vendors.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timeout = setTimeout(loadPrinters, 300); // Debounce
        return () => clearTimeout(timeout);
    }, [search, page]);

    const initiateStatusChange = (printer: AdminPrinter, action: 'verify' | 'suspend' | 'unsuspend') => {
        if (!admin) {
            toast.error("You must be logged in as admin to perform this action");
            return;
        }
        setConfirmation({ printer, action });
    };

    const executeStatusChange = async () => {
        if (!confirmation || !admin) return;

        const { printer, action } = confirmation;
        setProcessingId(printer.$id);

        try {
            await togglePrinterStatus(printer.$id, action, admin.name);
            playNotificationSound('success');
            toast.success(`Printer ${action}ed successfully`);

            // Optimistic update
            setPrinters(current => current.map(p => {
                if (p.$id === printer.$id) {
                    let newStatus = p.status;
                    if (action === 'verify') newStatus = 'verified';
                    if (action === 'suspend') newStatus = 'suspended';
                    if (action === 'unsuspend') newStatus = 'verified';
                    return { ...p, status: newStatus };
                }
                return p;
            }));
        } catch (error: any) {
            console.error(error);
            playNotificationSound('error');
            if (error.message?.includes('authorized') || error.code === 401) {
                toast.error("Permission Denied: Enable 'Any' (Guest) UPDATE permissions for 'Printers' in Appwrite Console.", { duration: 6000 });
            } else if (error.code === 400 && (error.message?.includes('Attribute') || error.message?.includes('status'))) {
                toast.error("Schema Mismatch: Please add 'status' (Enum: pending, verified, suspended) to the 'Printers' Collection in Appwrite.", { duration: 8000 });
            } else {
                toast.error(`Failed to update status: ${error.message}`);
            }
        } finally {
            setProcessingId(null);
            setConfirmation(null);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Vendor Directory & Governance</h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm">Manage, verify, and monitor all print shops.</p>
                </div>
                <div className="relative w-full sm:w-64">
                    <input
                        type="text"
                        placeholder="Search vendors..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    />
                    <SearchIcon className="absolute left-3 top-2.5 w-5 h-5 text-slate-400" />
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                        <thead className="bg-slate-50 dark:bg-slate-700/50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-white uppercase tracking-wider">Vendor</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-white uppercase tracking-wider">Contact</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-white uppercase tracking-wider">Status</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 dark:text-white uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-slate-800 divide-y divide-slate-200 dark:divide-slate-700">
                            {loading && printers.length === 0 ? (
                                <tr><td colSpan={4} className="p-8 text-center text-slate-500 dark:text-slate-400">Loading directory...</td></tr>
                            ) : printers.length === 0 ? (
                                <tr><td colSpan={4} className="p-8 text-center text-slate-500 dark:text-slate-400">No vendors found.</td></tr>
                            ) : (
                                printers.map((printer) => (
                                    <tr key={printer.$id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center">
                                                <div className="h-10 w-10 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-500 font-bold">
                                                    {printer.fullName?.charAt(0) || '?'}
                                                </div>
                                                <div className="ml-4">
                                                    <div className="text-sm font-medium text-slate-900 dark:text-white flex items-center gap-2">
                                                        {printer.fullName}
                                                        {printer.status === 'verified' && <CheckCircleIcon className="w-4 h-4 text-blue-500" />}
                                                    </div>
                                                    <div className="text-xs text-slate-500 dark:text-slate-400">Joined: {new Date(printer.$createdAt).toLocaleDateString()}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm text-slate-900 dark:text-white">{printer.email}</div>
                                            <div className="text-sm text-slate-500 dark:text-slate-400">{printer.phoneNumber}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                                                ${printer.status === 'verified' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' :
                                                    printer.status === 'suspended' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300' :
                                                        'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'}`}>
                                                {printer.status || 'Pending'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                                            {printer.status !== 'verified' && printer.status !== 'suspended' && (
                                                <button
                                                    onClick={() => initiateStatusChange(printer, 'verify')}
                                                    disabled={processingId === printer.$id}
                                                    className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300 disabled:opacity-50"
                                                >
                                                    {processingId === printer.$id ? '...' : 'Verify'}
                                                </button>
                                            )}
                                            {printer.status === 'suspended' ? (
                                                <button
                                                    onClick={() => initiateStatusChange(printer, 'unsuspend')}
                                                    disabled={processingId === printer.$id}
                                                    className="text-green-600 hover:text-green-900 dark:text-green-400 dark:hover:text-green-300 disabled:opacity-50"
                                                >
                                                    {processingId === printer.$id ? '...' : 'Unsuspend'}
                                                </button>
                                            ) : (
                                                <button
                                                    onClick={() => initiateStatusChange(printer, 'suspend')}
                                                    disabled={processingId === printer.$id}
                                                    className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300 disabled:opacity-50"
                                                >
                                                    {processingId === printer.$id ? '...' : 'Suspend'}
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                {/* Simple Pagination */}
                <div className="px-6 py-3 flex items-center justify-between border-t border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400">
                        Showing {printers.length} of {total} vendors
                    </div>
                    <div className="flex gap-2">
                        <button
                            disabled={page === 0}
                            onClick={() => setPage(p => p - 1)}
                            className="px-3 py-1 border dark:border-slate-600 rounded text-sm text-slate-700 dark:text-slate-300 disabled:opacity-50 hover:bg-slate-50 dark:hover:bg-slate-700/50"
                        >
                            Previous
                        </button>
                        <button
                            disabled={(page + 1) * 50 >= total}
                            onClick={() => setPage(p => p + 1)}
                            className="px-3 py-1 border dark:border-slate-600 rounded text-sm text-slate-700 dark:text-slate-300 disabled:opacity-50 hover:bg-slate-50 dark:hover:bg-slate-700/50"
                        >
                            Next
                        </button>
                    </div>
                </div>
            </div>

            {/* Confirmation Modal */}
            {confirmation && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200">
                        <div className="flex items-center gap-3 mb-4">
                            <div className={`p-2 rounded-full ${confirmation.action === 'suspend' ? 'bg-red-100 text-red-600' :
                                    confirmation.action === 'verify' ? 'bg-green-100 text-green-600' :
                                        'bg-blue-100 text-blue-600'
                                }`}>
                                <AlertTriangleIcon className="w-6 h-6" />
                            </div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white capitalize">
                                {confirmation.action} Printer?
                            </h3>
                        </div>

                        <p className="text-slate-600 dark:text-slate-300 mb-6">
                            {confirmation.action === 'suspend' && `Are you sure you want to SUSPEND ${confirmation.printer.fullName}? This will block their access immediately.`}
                            {confirmation.action === 'verify' && `Verify ${confirmation.printer.fullName} as a trusted vendor? This grants them the verified badge.`}
                            {confirmation.action === 'unsuspend' && `Are you sure you want to UNSUSPEND ${confirmation.printer.fullName}? This will restore their access.`}
                        </p>

                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setConfirmation(null)}
                                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-md transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={executeStatusChange}
                                disabled={!!processingId}
                                className={`px-4 py-2 text-sm font-medium text-white rounded-md shadow-sm transition-colors ${confirmation.action === 'suspend' ? 'bg-red-600 hover:bg-red-700' :
                                        confirmation.action === 'verify' ? 'bg-green-600 hover:bg-green-700' :
                                            'bg-blue-600 hover:bg-blue-700'
                                    }`}
                            >
                                {processingId ? <SpinnerIcon className="w-5 h-5 animate-spin" /> : 'Confirm'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default VendorManager;
