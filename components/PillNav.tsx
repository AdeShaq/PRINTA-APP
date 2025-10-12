import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { UserIcon, FileTextIcon, HistoryIcon, CreditCardIcon } from './icons';

interface PillNavProps {
    printerId?: string;
}

const PillNav: React.FC<PillNavProps> = ({ printerId }) => {
    const navigate = useNavigate();
    const location = useLocation();

    const getActiveClass = (path: string) => {
        if (path === `/p/${printerId}` && location.pathname.startsWith('/p/')) {
            return 'bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-300';
        }
        return location.pathname === path
            ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-300'
            : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700';
    };

    const showProfile = !!printerId;

    return (
        <nav className="w-auto max-w-sm mx-auto my-4">
            <div className="flex items-center justify-center gap-1 bg-white/70 dark:bg-slate-800/70 backdrop-blur-lg rounded-full shadow-lg p-1.5">
                {showProfile && (
                    <button onClick={() => navigate(`/p/${printerId}`)} className={`flex flex-col items-center justify-center text-xs w-20 h-14 rounded-full transition-colors ${getActiveClass(`/p/${printerId}`)}`}>
                        <UserIcon className="w-5 h-5" />
                        <span className="mt-1">Profile</span>
                    </button>
                )}
                <button onClick={() => navigate('/history/files', { state: { printerId } })} className={`flex flex-col items-center justify-center text-xs w-20 h-14 rounded-full transition-colors ${getActiveClass('/history/files')}`}>
                    <FileTextIcon className="w-5 h-5" />
                    <span className="mt-1">History</span>
                </button>
                <button onClick={() => navigate('/history/scanned', { state: { printerId } })} className={`flex flex-col items-center justify-center text-xs w-20 h-14 rounded-full transition-colors ${getActiveClass('/history/scanned')}`}>
                    <HistoryIcon className="w-5 h-5" />
                    <span className="mt-1">Scanned</span>
                </button>
                <button onClick={() => navigate('/history/requests', { state: { printerId } })} className={`flex flex-col items-center justify-center text-xs w-20 h-14 rounded-full transition-colors ${getActiveClass('/history/requests')}`}>
                    <CreditCardIcon className="w-5 h-5" />
                    <span className="mt-1">Requests</span>
                </button>
            </div>
        </nav>
    );
};

export default PillNav;