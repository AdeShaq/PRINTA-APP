import React, { useState } from 'react';
import { useAdmin } from '../../contexts/AdminContext';
import { exportData } from '../../services/admin';
import { DownloadIcon, FileTextIcon, UserIcon, PrinterIcon } from '../../components/icons';
import toast from 'react-hot-toast';

const DataExportPage: React.FC = () => {
    const { admin } = useAdmin();
    const [loading, setLoading] = useState<string | null>(null);

    const handleExport = async (type: 'printers' | 'jobs' | 'logs') => {
        setLoading(type);
        try {
            const success = await exportData(type);
            if (success) toast.success(`${type.toUpperCase()} export downloaded`);
            else toast.error("No data available to export");
        } catch (error: any) {
            console.error(error);
            toast.error(`Export failed: ${error.message || "Network error"}`);
        } finally {
            setLoading(null);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <DownloadIcon className="w-8 h-8 text-blue-500" />
                    Data Export Center
                </h1>
                <p className="text-slate-500 dark:text-slate-400 text-sm">Download platform data for external analysis (CSV Format).</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* Printers Export */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 hover:border-blue-400 transition-colors">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="p-3 bg-blue-100 dark:bg-blue-900/40 text-blue-600 rounded-lg">
                            <PrinterIcon className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-slate-900 dark:text-white">Vendor Registry</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">Contact info & verification status</p>
                        </div>
                    </div>
                    <button
                        onClick={() => handleExport('printers')}
                        disabled={!!loading}
                        className="w-full py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-white transition flex items-center justify-center gap-2"
                    >
                        {loading === 'printers' ? 'Generating...' : 'Export CSV'}
                    </button>
                </div>

                {/* Jobs Export */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 hover:border-blue-400 transition-colors">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="p-3 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 rounded-lg">
                            <FileTextIcon className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-slate-900 dark:text-white">Job History</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">All print requests & statuses</p>
                        </div>
                    </div>
                    <button
                        onClick={() => handleExport('jobs')}
                        disabled={!!loading}
                        className="w-full py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-white transition flex items-center justify-center gap-2"
                    >
                        {loading === 'jobs' ? 'Generating...' : 'Export CSV'}
                    </button>
                </div>

                {/* Logs Export */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 hover:border-blue-400 transition-colors">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="p-3 bg-slate-100 dark:bg-slate-700 text-slate-600 rounded-lg">
                            <FileTextIcon className="w-6 h-6" /> {/* Reusing FileText as Shield/Log icon */}
                        </div>
                        <div>
                            <h3 className="font-semibold text-slate-900 dark:text-white">Security Logs</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">Full immutable audit trail</p>
                        </div>
                    </div>
                    <button
                        onClick={() => handleExport('logs')}
                        disabled={!!loading}
                        className="w-full py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-white transition flex items-center justify-center gap-2"
                    >
                        {loading === 'logs' ? 'Generating...' : 'Export CSV'}
                    </button>
                </div>

            </div>
        </div>
    );
};

export default DataExportPage;
