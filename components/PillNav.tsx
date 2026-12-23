import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { UserIcon, FileTextIcon, HistoryIcon, CreditCardIcon } from './icons';

interface PillNavProps {
    printerId?: string;
    onInk?: boolean;
}

// The customer's tab bar: the printer they are sending to, and what they sent, scanned and paid.
const PillNav: React.FC<PillNavProps> = ({ printerId, onInk }) => {
    const navigate = useNavigate();
    const location = useLocation();

    const tabs = [
        ...(printerId ? [{ path: `/p/${printerId}`, label: 'Printer', Icon: UserIcon, active: location.pathname.startsWith('/p/') }] : []),
        { path: '/history/files', label: 'Files', Icon: FileTextIcon, active: location.pathname === '/history/files' },
        { path: '/history/scanned', label: 'Printers', Icon: HistoryIcon, active: location.pathname === '/history/scanned' },
        { path: '/history/requests', label: 'Payments', Icon: CreditCardIcon, active: location.pathname === '/history/requests' },
    ];

    return (
        <nav aria-label="Your activity" className="mx-auto my-4 px-4 no-print">
            <div className={`flex items-center gap-1 p-1 rounded-2xl border ${onInk ? 'border-ink-line bg-ink-2/80 backdrop-blur' : 'border-border bg-surface dark:border-slate-700/70 dark:bg-slate-800'}`}>
                {tabs.map(({ path, label, Icon, active }) => (
                    <button
                        key={path}
                        onClick={() => navigate(path, path.startsWith('/history') ? { state: { printerId } } : undefined)}
                        aria-current={active ? 'page' : undefined}
                        className={`flex flex-col items-center justify-center gap-1 w-[72px] h-12 rounded-xl text-xs transition-colors ${
                            onInk
                                ? (active ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white hover:bg-surface/5')
                                : active
                                    ? 'bg-slate-100 text-slate-900 dark:bg-slate-700 dark:text-white'
                                    : 'text-slate-500 hover:text-slate-900 hover:bg-surface-hover dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700/50'
                        }`}
                    >
                        <Icon className="w-[18px] h-[18px]" />
                        <span>{label}</span>
                    </button>
                ))}
            </div>
        </nav>
    );
};

export default PillNav;
