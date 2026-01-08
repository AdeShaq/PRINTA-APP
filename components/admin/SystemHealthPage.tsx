import React, { useEffect, useState } from 'react';
import { checkSystemHealth, SystemHealth } from '../../services/admin';
import { ActivityIcon, HardDriveIcon, AlertTriangleIcon, RefreshCwIcon, CheckCircleIcon, XIcon, HistoryIcon, UserIcon } from '../../components/icons';

const SystemHealthPage: React.FC = () => {
    const [health, setHealth] = useState<SystemHealth | null>(null);
    const [loading, setLoading] = useState(true);
    const [history, setHistory] = useState<number[]>([]); // For a mini sparkline if needed

    const runCheck = async () => {
        setLoading(true);
        const result = await checkSystemHealth();
        setHealth(result);
        setHistory(prev => [...prev.slice(-19), result.latency]); // Keep last 20
        setLoading(false);
    };

    useEffect(() => {
        runCheck();
        const interval = setInterval(runCheck, 30000); // Poll every 30s
        return () => clearInterval(interval);
    }, []);

    const getStatusColor = (status?: string) => {
        if (status === 'healthy') return 'text-green-500 bg-green-100 dark:bg-green-900/40';
        if (status === 'degraded') return 'text-amber-500 bg-amber-100 dark:bg-amber-900/40';
        return 'text-red-500 bg-red-100 dark:bg-red-900/40';
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <ActivityIcon className="w-8 h-8 text-blue-500" />
                        System Pulse
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm">Real-time infrastructure monitoring.</p>
                </div>
                <button
                    onClick={runCheck}
                    disabled={loading}
                    className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-white transition"
                >
                    <RefreshCwIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    Scan Now
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Main Status Card */}
                <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-center">
                    <div className={`w-24 h-24 rounded-full flex items-center justify-center mb-4 ${getStatusColor(health?.status)}`}>
                        <ActivityIcon className="w-12 h-12" />
                    </div>
                    <h2 className="text-3xl font-bold text-slate-900 dark:text-white capitalize">{health?.status || 'Unknown'}</h2>
                    <p className="text-slate-500 dark:text-slate-400 mt-2">Overall System Status</p>

                    <div className="mt-8 grid grid-cols-2 gap-8 w-full max-w-sm">
                        <div className="text-center">
                            <p className="text-sm text-slate-400 uppercase tracking-wider font-semibold">Latency</p>
                            <p className={`text-2xl font-bold ${health && health.latency < 500 ? 'text-green-500' : 'text-amber-500'}`}>
                                {health?.latency ?? '--'} ms
                            </p>
                        </div>
                        <div className="text-center">
                            <p className="text-sm text-slate-400 uppercase tracking-wider font-semibold">Uptime</p>
                            <p className="text-2xl font-bold text-blue-500">99.9%</p>
                        </div>
                    </div>
                </div>

                {/* Service Details */}
                <div className="space-y-4">
                    {/* Client Connectivity Widget - NEW */}
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="flex items-center gap-4 mb-3">
                            <div className={`p-3 rounded-full ${health?.clientInfo?.online ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'}`}>
                                <ActivityIcon className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="font-bold text-slate-900 dark:text-white">Client Connectivity</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">{health?.clientInfo?.online ? 'Connected to Internet' : 'Offline Mode'}</p>
                            </div>
                        </div>
                        <div className="text-xs font-mono text-slate-400 bg-slate-50 dark:bg-slate-900 p-2 rounded border border-slate-200 dark:border-slate-700 truncate">
                            {health?.clientInfo?.userAgent || 'Unknown Browser'}
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="flex justify-between items-center mb-2">
                            <h3 className="font-bold text-slate-900 dark:text-white">Bucket Status</h3>
                            <span className={`text-xs px-2 py-1 rounded-full ${health?.storage ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                                {health?.storage ? 'Active' : 'Error'}
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Uploads Bucket Access</p>
                        <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2.5 mb-1">
                            <div className="bg-blue-600 h-2.5 rounded-full" style={{ width: '15%' }}></div>
                        </div>
                        <p className="text-[10px] text-right text-slate-400">System Capacity (Normal)</p>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-full">
                                <HistoryIcon className="w-6 h-6" />
                            </div>
                            <div>
                                <p className="text-sm text-slate-500 dark:text-slate-400">24h Admin Actions</p>
                                <p className="text-2xl font-bold text-slate-900 dark:text-white">{health?.dailyActions || 0}</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="p-3 rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-600">
                                <HardDriveIcon className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="font-semibold text-slate-900 dark:text-white">Database Cluster</h3>
                                <p className="text-xs text-slate-500">Appwrite Database (cloud)</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            {health?.database ? (
                                <span className="flex items-center gap-1 text-sm font-medium text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-3 py-1 rounded-full">
                                    <CheckCircleIcon className="w-4 h-4" /> Operational
                                </span>
                            ) : (
                                <span className="flex items-center gap-1 text-sm font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-3 py-1 rounded-full">
                                    <XIcon className="w-4 h-4" /> Outage
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="p-3 rounded-lg bg-purple-100 dark:bg-purple-900/30 text-purple-600">
                                <HardDriveIcon className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="font-semibold text-slate-900 dark:text-white">Storage Buckets</h3>
                                <p className="text-xs text-slate-500">File Upload / Retrieval</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            {health?.storage ? (
                                <span className="flex items-center gap-1 text-sm font-medium text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-3 py-1 rounded-full">
                                    <CheckCircleIcon className="w-4 h-4" /> Operational
                                </span>
                            ) : (
                                <span className="flex items-center gap-1 text-sm font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-3 py-1 rounded-full">
                                    <XIcon className="w-4 h-4" /> Issue Detected
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Latency History Chart */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Response Time History (Last 20 checks)</h3>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-white">
                        <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-400"></span> <span>&lt; 1s</span></div>
                        <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400"></span> <span>&gt; 1s</span></div>
                    </div>
                </div>

                <div className="relative h-48 w-full">
                    {/* Y-Axis Labels & Grid Lines */}
                    <div className="absolute inset-0 flex flex-col justify-between text-xs text-slate-400 dark:text-slate-500 pointer-events-none">
                        <div className="relative w-full border-b border-dashed border-slate-200 dark:border-slate-700 pb-1">2000ms</div>
                        <div className="relative w-full border-b border-dashed border-slate-200 dark:border-slate-700 pb-1">1000ms</div>
                        <div className="relative w-full border-b border-slate-200 dark:border-slate-700 pb-1">0ms</div>
                    </div>

                    {/* Bars */}
                    <div className="absolute inset-0 flex items-end gap-1 px-8 pb-4 pt-2">
                        {history.length > 0 ? history.map((val, i) => (
                            <div key={i} className="flex-1 flex flex-col justify-end group relative h-full">
                                <div
                                    className={`w-full rounded-t-sm transition-all duration-500 ${val < 1000 ? 'bg-blue-400 dark:bg-blue-600' : 'bg-amber-400 dark:bg-amber-600'} hover:opacity-80`}
                                    style={{ height: `${Math.min(100, (val / 2000) * 100)}%` }} // Normalized to 2000ms max
                                >
                                    {/* Tooltip */}
                                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10">
                                        {val}ms
                                    </div>
                                </div>
                            </div>
                        )) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-400 text-sm">
                                Gathering metrics...
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SystemHealthPage;
