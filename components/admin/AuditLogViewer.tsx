import React, { useEffect, useState } from 'react';
import { getAdminLogs, AdminLog } from '../../services/admin';
import { HistoryIcon, RefreshCwIcon, ShieldCheckIcon, AlertTriangleIcon, SearchIcon } from '../../components/icons';
import { Models } from 'appwrite';
import toast from 'react-hot-toast';

// Extend AdminLog with Appwrite Document properties
interface LogDocument extends Models.Document {
    adminName: string;
    actionType: string;
    targetId: string;
    details: string;
}

const AuditLogViewer: React.FC = () => {
    const [logs, setLogs] = useState<LogDocument[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('');

    const loadLogs = async () => {
        setLoading(true);
        try {
            const response = await getAdminLogs(100); // Fetch last 100 logs
            setLogs(response.documents as unknown as LogDocument[]);
        } catch (error) {
            console.error(error);
            toast.error("Failed to retrieve audit logs");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadLogs();
    }, []);

    const getActionColor = (action: string) => {
        if (action.includes('DELETE')) return 'text-red-600 bg-red-100 dark:bg-red-900/30';
        if (action.includes('SUSPEND')) return 'text-amber-600 bg-amber-100 dark:bg-amber-900/30';
        if (action.includes('VERIFY')) return 'text-green-600 bg-green-100 dark:bg-green-900/30';
        if (action.includes('LOGIN')) return 'text-blue-600 bg-blue-100 dark:bg-blue-900/30';
        return 'text-slate-600 bg-slate-100 dark:bg-slate-700';
    };

    const filteredLogs = logs.filter(log =>
        log.adminName.toLowerCase().includes(filter.toLowerCase()) ||
        log.actionType.toLowerCase().includes(filter.toLowerCase()) ||
        log.details.toLowerCase().includes(filter.toLowerCase())
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <HistoryIcon className="w-8 h-8 text-blue-500" />
                        Security Audit Logs
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm">Immutable record of all administrative actions for forensics and accountability.</p>
                </div>

                <div className="flex gap-2 w-full sm:w-auto">
                    <div className="relative flex-grow sm:w-64">
                        <input
                            type="text"
                            placeholder="Search logs..."
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                        <SearchIcon className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                    </div>
                    <button
                        onClick={loadLogs}
                        disabled={loading}
                        className="p-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                        title="Refresh Logs"
                    >
                        <RefreshCwIcon className={`w-5 h-5 text-slate-600 dark:text-slate-300 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                        <thead className="bg-slate-50 dark:bg-slate-700/50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-300 uppercase tracking-wider">Time</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-300 uppercase tracking-wider">Admin</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-300 uppercase tracking-wider">Action</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-300 uppercase tracking-wider">Details</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-300 uppercase tracking-wider">Target ID</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-slate-800 divide-y divide-slate-200 dark:divide-slate-700">
                            {loading && logs.length === 0 ? (
                                <tr><td colSpan={5} className="p-8 text-center text-slate-500">Retrieving security records...</td></tr>
                            ) : filteredLogs.length === 0 ? (
                                <tr><td colSpan={5} className="p-8 text-center text-slate-500">No logs found matching your criteria.</td></tr>
                            ) : (
                                filteredLogs.map((log) => (
                                    <tr key={log.$id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 font-mono">
                                            {new Date(log.$createdAt).toLocaleString()}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center">
                                                <div className="h-6 w-6 rounded-full bg-slate-200 dark:bg-slate-600 flex items-center justify-center text-xs font-bold mr-2">
                                                    {log.adminName.charAt(0)}
                                                </div>
                                                <span className="text-sm font-medium text-slate-900 dark:text-white">{log.adminName}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`px-2 py-1 text-xs font-bold rounded-full border border-opacity-20 ${getActionColor(log.actionType)}`}>
                                                {log.actionType}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300 max-w-md truncate" title={log.details}>
                                            {log.details}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-400 font-mono">
                                            {log.targetId}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default AuditLogViewer;
