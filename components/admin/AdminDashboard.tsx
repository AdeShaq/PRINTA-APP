import React, { useEffect, useState } from 'react';
import { useAdmin } from '../../contexts/AdminContext';
import { fetchGlobalStats, GlobalStats, checkSystemHealth, SystemHealth, getAdminLogs } from '../../services/admin';
import { SpinnerIcon, RefreshCwIcon, AlertTriangleIcon, ActivityIcon, HistoryIcon, CheckCircleIcon, UserIcon } from '../../components/icons';
import toast from 'react-hot-toast';

const AdminDashboard: React.FC = () => {
    const { admin } = useAdmin();
    const [stats, setStats] = useState<GlobalStats | null>(null);
    const [health, setHealth] = useState<SystemHealth | null>(null);
    const [recentLogs, setRecentLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadData = async () => {
        setLoading(true);
        setError(null);
        try {
            // Parallel fetch for speed
            const [globalStats, systemHealth, logs] = await Promise.all([
                fetchGlobalStats(),
                checkSystemHealth(),
                getAdminLogs(5) // Get last 5 logs for activity feed
            ]);

            setStats(globalStats);
            setHealth(systemHealth);
            setRecentLogs(logs.documents);
        } catch (err: any) {
            console.error("Failed to load dashboard data", err);
            setError("Some real-time data metrics failed to sync.");
            toast.error("Dashboard partial sync completed");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
        const interval = setInterval(loadData, 30000); // Poll every 30s for real-time updates
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Executive Dashboard</h1>
                    <p className="text-slate-600 dark:text-slate-400 mt-1">Welcome back, {admin?.name}. Platform status overview.</p>
                </div>
                <button
                    onClick={loadData}
                    disabled={loading}
                    className="p-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-full hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                    title="Refresh Data"
                >
                    <RefreshCwIcon className={`w-5 h-5 text-slate-600 dark:text-slate-300 ${loading ? 'animate-spin' : ''}`} />
                </button>
            </div>

            {error && (
                <div className="bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 p-4 rounded-lg flex items-center gap-3 border border-amber-200 dark:border-amber-800">
                    <AlertTriangleIcon className="w-5 h-5" />
                    {error}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* KPI Cards */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 relative overflow-hidden group hover:border-blue-400 transition-colors">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <UserIcon className="w-24 h-24 text-blue-600" />
                    </div>
                    <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider relative z-10">Total Printers</h3>
                    <p className="mt-2 text-4xl font-bold text-slate-900 dark:text-white relative z-10">
                        {loading ? <SpinnerIcon className="w-8 h-8 opacity-50" /> : (stats?.totalPrinters ?? '--')}
                    </p>
                    <p className="mt-4 text-xs text-green-600 font-medium relative z-10 flex items-center">
                        <span className="w-2 h-2 rounded-full bg-green-500 mr-2"></span>
                        Active Network
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 relative overflow-hidden group hover:border-blue-400 transition-colors">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <CheckCircleIcon className="w-24 h-24 text-blue-600" />
                    </div>
                    <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider relative z-10">Job Success Rate</h3>
                    <p className="mt-2 text-4xl font-bold text-blue-600 dark:text-blue-400 relative z-10">
                        {loading ? <SpinnerIcon className="w-8 h-8 opacity-50" /> : (stats?.successRate ?? '--')}%
                    </p>
                    <p className="mt-4 text-xs text-blue-600 font-medium relative z-10 flex items-center">
                        <span className="w-2 h-2 rounded-full bg-blue-500 mr-2 animate-pulse"></span>
                        {stats?.activeJobs ?? 0} Jobs Processing
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 relative overflow-hidden group hover:border-purple-400 transition-colors">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <ActivityIcon className="w-24 h-24 text-purple-600" />
                    </div>
                    <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider relative z-10">Storage Utilization</h3>
                    <p className="mt-2 text-4xl font-bold text-purple-600 dark:text-purple-400 relative z-10">
                        {loading ? <SpinnerIcon className="w-8 h-8 opacity-50" /> : (stats?.totalFiles ?? '--')} <span className="text-lg text-slate-400 font-normal">Files</span>
                    </p>
                    <p className="mt-4 text-xs text-purple-600 font-medium relative z-10 flex items-center">
                        <span className="w-2 h-2 rounded-full bg-purple-500 mr-2"></span>
                        ~{stats?.storageUsedGB ?? 0} MB Est. Usage
                    </p>
                </div>
            </div>

            {/* Additional Widgets Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* System Health Widget */}
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <ActivityIcon className="w-5 h-5 text-blue-500" /> System Pulse
                        </h3>
                        <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${health?.status === 'healthy' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                            {health?.status || 'Unknown'}
                        </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg group relative">
                            <p className="text-xs text-slate-500 dark:text-slate-400 uppercase border-b border-dotted border-slate-400 inline-block cursor-help" title="Time taken for the server to process a request">Avg. Response Time</p>
                            <p className="text-xl font-mono font-bold mt-1 text-slate-900 dark:text-white">{health?.latency ? `${health.latency}ms` : '--'}</p>
                            <p className="text-[10px] text-slate-400 mt-1">Server & Database Ping</p>
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
                            <p className="text-xs text-slate-500 dark:text-slate-400 uppercase">24h Actions</p>
                            <p className="text-xl font-mono font-bold mt-1 text-slate-900 dark:text-white">{health?.dailyActions ?? 0}</p>
                        </div>
                    </div>
                </div>

                {/* Recent Activity Feed */}
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <HistoryIcon className="w-5 h-5 text-indigo-500" /> Recent Activity
                        </h3>
                    </div>
                    <div className="space-y-4">
                        {loading && recentLogs.length === 0 ? (
                            <p className="text-slate-500 dark:text-slate-400 text-sm text-center py-4">Loading feed...</p>
                        ) : recentLogs.length === 0 ? (
                            <p className="text-slate-500 dark:text-slate-400 text-sm text-center py-4">No recent activity logged.</p>
                        ) : (
                            recentLogs.map((log: any) => (
                                <div key={log.$id} className="flex items-start gap-3 border-b border-slate-100 dark:border-slate-700/50 last:border-0 pb-3 last:pb-0">
                                    <div className="mt-1 min-w-[6px] h-[6px] rounded-full bg-blue-400"></div>
                                    <div>
                                        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                            <span className="font-bold text-slate-900 dark:text-white">{log.adminName}</span> {log.actionType.toLowerCase().replace('_', ' ')}
                                        </p>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            {new Date(log.$createdAt).toLocaleTimeString()} - <span className="italic">{log.targetId}</span>
                                        </p>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
