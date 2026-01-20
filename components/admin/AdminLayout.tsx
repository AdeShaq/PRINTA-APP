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

    if (loading) return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">Loading Admin...</div>;

    if (!admin) {
        return <Navigate to="/admin/login" replace />;
    }

    const navItems = [
        { path: '/admin/dashboard', label: 'Dashboard', icon: RefreshCwIcon, permission: 'dashboard' },
        { path: '/admin/vendors', label: 'Vendors & KYC', icon: UserIcon, permission: 'vendors' },
        { path: '/admin/health', label: 'System Health', icon: AlertTriangleIcon, permission: 'health' },
        // { path: '/admin/storage', label: 'Storage', icon: UploadCloudIcon, permission: 'storage' },
        { path: '/admin/broadcasts', label: 'Megaphone', icon: ShareIcon, permission: 'broadcasts' },
        { path: '/admin/logs', label: 'Audit Logs', icon: HistoryIcon, permission: 'logs' },
        { path: '/admin/export', label: 'Data Export', icon: DownloadIcon, permission: 'export' },
        // Access Control is special - Master only
        { path: '/admin/access', label: 'Access Control', icon: ShieldCheckIcon, permission: 'master_only' },
    ];

    const filteredNavItems = navItems.filter(item => {
        if (admin.role === 'master') return true;
        if (item.permission === 'master_only') return false;
        return admin.permissions.includes(item.permission) || admin.permissions.includes('*');
    });

    return (
        <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex">
            {/* Sidebar */}
            <aside className="w-64 bg-slate-800 text-white flex-shrink-0 hidden md:flex flex-col sticky top-0 h-screen">
                <div className="p-6">
                    <div className="dark">
                        <LogoNavbar className="h-8 w-auto text-white" />
                    </div>
                    <div className="mt-2 text-xs text-slate-400 uppercase tracking-widest font-semibold">Admin Portal</div>
                </div>

                <nav className="flex-grow px-4 space-y-1 mt-4">
                    {filteredNavItems.map(item => (
                        <Link
                            key={item.path}
                            to={item.path}
                            className={`flex items-center px-4 py-3 text-sm font-medium rounded-md transition-colors ${location.pathname === item.path
                                ? 'bg-blue-600 text-white'
                                : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                                }`}
                        >
                            <item.icon className="w-5 h-5 mr-3" />
                            {item.label}
                        </Link>
                    ))}
                </nav>

                <div className="p-4 border-t border-slate-700">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center font-bold">
                            {admin.name.charAt(0)}
                        </div>
                        <div className="overflow-hidden">
                            <p className="text-sm font-medium truncate">{admin.name}</p>
                            <p className="text-xs text-slate-400 truncate capitalize">{admin.role}</p>
                        </div>
                    </div>
                    <button
                        onClick={logout}
                        className="w-full flex items-center justify-center px-4 py-2 border border-slate-600 rounded-md shadow-sm text-sm font-medium text-slate-300 hover:bg-slate-700 focus:outline-none"
                    >
                        Sign Out
                    </button>
                </div>
            </aside>

            {/* Mobile Header (TODO: Add functionality for mobile toggle) */}
            <div className="md:hidden">
                {/* Minimal mobile text for now */}
            </div>

            {/* Main Content */}
            <main className="flex-grow overflow-auto p-4 md:p-8">
                <div className="flex justify-end mb-4">
                    <ThemeToggleButton />
                </div>
                <Outlet />
            </main>
        </div>
    );
};

export default AdminLayout;
