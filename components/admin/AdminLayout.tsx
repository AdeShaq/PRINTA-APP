import React from 'react';
import { Outlet, Navigate, Link, useLocation } from 'react-router-dom';
import { useAdmin } from '../../contexts/AdminContext';
import { LogoFull, LogoNavbar } from '../Logo';
import {
    UserIcon,
    UploadCloudIcon,
    MessageSquareIcon,
    ShareIcon,
    HistoryIcon,
    ShieldCheckIcon,
    AlertTriangleIcon,
    RefreshCwIcon,
    DownloadIcon
} from '../../components/icons';
import ThemeToggleButton from '../ThemeToggleButton';

const AdminLayout: React.FC = () => {
    const { admin, loading, logout } = useAdmin();
    const location = useLocation();

    if (loading) return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">Loading admin</div>;

    if (!admin) {
        return <Navigate to="/admin/login" replace />;
    }

    const navItems = [
        { path: '/admin/dashboard', label: 'Overview', icon: RefreshCwIcon, permission: 'dashboard' },
        { path: '/admin/vendors', label: 'Printers', icon: UserIcon, permission: 'vendors' },
        { path: '/admin/health', label: 'System health', icon: AlertTriangleIcon, permission: 'health' },
        { path: '/admin/broadcasts', label: 'Broadcasts', icon: ShareIcon, permission: 'broadcasts' },
        { path: '/admin/logs', label: 'Audit log', icon: HistoryIcon, permission: 'logs' },
        { path: '/admin/export', label: 'Data export', icon: DownloadIcon, permission: 'export' },
        // Access Control is special - Master only
        { path: '/admin/access', label: 'Access codes', icon: ShieldCheckIcon, permission: 'master_only' },
    ];

    const filteredNavItems = navItems.filter(item => {
        if (admin.role === 'master') return true;
        if (item.permission === 'master_only') return false;
        return admin.permissions.includes(item.permission) || admin.permissions.includes('*');
    });

    const linkClass = (active: boolean) => `flex items-center gap-2.5 h-9 px-3 rounded-lg text-sm transition-colors ${active
        ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700'
        : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white'}`;

    return (
        <div className="min-h-screen flex flex-col md:flex-row">
            <aside className="w-60 flex-shrink-0 hidden md:flex flex-col sticky top-0 h-screen border-r border-slate-200 bg-slate-100/60 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="h-16 px-5 flex items-center justify-between">
                    <LogoNavbar />
                    <span className="text-xs text-slate-500 dark:text-slate-400">Admin</span>
                </div>

                <nav className="flex-grow px-3 mt-2 space-y-0.5" aria-label="Admin">
                    {filteredNavItems.map(item => (
                        <Link key={item.path} to={item.path} aria-current={location.pathname === item.path ? 'page' : undefined} className={linkClass(location.pathname === item.path)}>
                            <item.icon className="w-4 h-4 shrink-0" />
                            {item.label}
                        </Link>
                    ))}
                </nav>

                <div className="p-3 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-3 px-2 py-2">
                        <div className="w-8 h-8 rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900 grid place-items-center text-sm font-medium">
                            {admin.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-grow">
                            <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{admin.name}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate capitalize">{admin.role}</p>
                        </div>
                        <ThemeToggleButton />
                    </div>
                    <button onClick={logout} className="btn btn-ghost btn-sm w-full mt-1">Sign out</button>
                </div>
            </aside>

            {/* Mobile: a top bar with the sections in a scrolling row */}
            <div className="md:hidden sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
                <div className="h-14 px-4 flex items-center justify-between">
                    <LogoNavbar />
                    <div className="flex items-center gap-1">
                        <ThemeToggleButton />
                        <button onClick={logout} className="btn btn-ghost btn-sm">Sign out</button>
                    </div>
                </div>
                <nav className="flex gap-1 px-3 pb-2 overflow-x-auto" aria-label="Admin">
                    {filteredNavItems.map(item => (
                        <Link key={item.path} to={item.path} aria-current={location.pathname === item.path ? 'page' : undefined} className={`${linkClass(location.pathname === item.path)} whitespace-nowrap h-8`}>
                            {item.label}
                        </Link>
                    ))}
                </nav>
            </div>

            <main className="flex-grow min-w-0 px-4 py-6 md:px-8 md:py-8">
                <div className="max-w-6xl mx-auto">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default AdminLayout;
