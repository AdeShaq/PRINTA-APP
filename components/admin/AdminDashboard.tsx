import React, { useEffect, useState } from 'react';
import { useAdmin } from '../../contexts/AdminContext';
import { fetchGlobalStats, GlobalStats, checkSystemHealth, SystemHealth, getAdminLogs } from '../../services/admin';
import { SpinnerIcon, RefreshCwIcon, AlertTriangleIcon, ActivityIcon, HistoryIcon, CheckCircleIcon, UserIcon } from '../../components/icons';
import toast from 'react-hot-toast';
import Counter from '../bits/Counter';
import BrandBand from '../BrandBand';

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
            
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
        const interval = setInterval(loadData, 30000); // Poll every 30s for real-time updates
        return () => clearInterval(interval);
    }, []);

    const month = new Date().toLocaleDateString('en-NG', { month: 'long', year: 'numeric' });
    const stats4 = [
        { label: 'Printers', value: stats?.totalPrinters, note: 'Signed up on PRINTA', accent: true },
        { label: 'Jobs in progress', value: stats?.activeJobs, note: 'Files waiting to be printed' },
        { label: 'Job success rate', value: stats?.successRate, suffix: '%', note: 'Jobs marked done' },
        { label: 'Admin actions', value: health?.dailyActions, note: 'In the last 24 hours' },
    ];

    return (
        <div className="space-y-6 animate-enter">
            <BrandBand as="div" fade="edges" intensity={0.4} className="rounded-3xl px-5 sm:px-8 pt-6 pb-6">
                <div className="flex justify-between items-end gap-4">
                    <div>
                        <p className="text-sm text-slate-400">{month}</p>
                        <h1 className="mt-1 text-[32px] leading-tight font-semibold tracking-tight text-white">Overview</h1>
                    </div>
                    <button onClick={loadData} disabled={loading} className="btn btn-sm btn-on-ink" aria-label="Refresh">
                        <RefreshCwIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                </div>
                <dl className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-px rounded-2xl overflow-hidden border border-ink-line bg-ink-line">
                    {stats4.map((st) => (
                        <div key={st.label} className="bg-ink-2/90 backdrop-blur p-4 sm:p-5">
                            <dt className="text-sm text-slate-400">{st.label}</dt>
                            <dd className={`mt-2 h-10 flex items-center text-[32px] font-semibold num ${st.accent ? 'text-blue-300' : 'text-white'}`}>
                                {typeof st.value === 'number'
                                    ? <Counter value={st.value} fontSize={32} fontWeight={600} suffix={st.suffix} tabular intro />
                                    : <span className="text-slate-600">—</span>}
                            </dd>
                            <p className="mt-1 text-xs text-slate-500">{st.note}</p>
                        </div>
                    ))}
                </dl>
            </BrandBand>

            {error && (
                <div role="alert" className="text-sm bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 p-3 rounded-lg flex items-center gap-2 border border-amber-200 dark:border-amber-800">
                    <AlertTriangleIcon className="w-4 h-4 shrink-0" />
                    Some figures could not be loaded. They will retry in 30 seconds.
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4">
                <div className="card p-5">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-medium text-slate-900 dark:text-white">System</h2>
                        <span className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                            <span className={`dot ${health?.status === 'healthy' ? 'bg-green-500' : health ? 'bg-red-500' : 'bg-slate-400'}`} />
                            {health?.status === 'healthy' ? 'Healthy' : health?.status ? 'Needs attention' : 'Checking'}
                        </span>
                    </div>
                    <dl className="mt-4 divide-y divide-slate-100 dark:divide-slate-700/70 text-sm">
                        <div className="flex justify-between py-2.5"><dt className="text-slate-500 dark:text-slate-400">Response time</dt><dd className="font-mono text-slate-900 dark:text-white num">{health?.latency ? `${health.latency} ms` : '—'}</dd></div>
                        <div className="flex justify-between py-2.5"><dt className="text-slate-500 dark:text-slate-400">Admin actions, 24 h</dt><dd className="font-mono text-slate-900 dark:text-white num">{health?.dailyActions ?? '—'}</dd></div>
                    </dl>
                </div>

                <div className="card p-5">
                    <h2 className="text-base font-medium text-slate-900 dark:text-white">Recent activity</h2>
                    <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-700/70">
                        {loading && recentLogs.length === 0 ? (
                            <li className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">Loading</li>
                        ) : recentLogs.length === 0 ? (
                            <li className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">Nothing logged yet</li>
                        ) : (
                            recentLogs.map((log: any) => (
                                <li key={log.$id} className="flex items-baseline justify-between gap-4 py-2.5">
                                    <p className="text-sm text-slate-700 dark:text-slate-300 min-w-0 truncate">
                                        <span className="font-medium text-slate-900 dark:text-white">{log.adminName}</span> {String(log.actionType).toLowerCase().replace(/_/g, ' ')}
                                    </p>
                                    <time className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0 num">{new Date(log.$createdAt).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}</time>
                                </li>
                            ))
                        )}
                    </ul>
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
