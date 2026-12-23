import React, { useState, useRef, useEffect } from 'react';
import { useNotifications, Broadcast } from '../contexts/NotificationContext';
import { AlertTriangleIcon, InfoIcon, MegaphoneIcon, XIcon, CheckIcon } from './icons';

export const NotificationCenter: React.FC = () => {
    const { unreadCount, notifications, markAsRead, markAllAsRead } = useNotifications();
    const [isOpen, setIsOpen] = useState(false);
    const [selectedBroadcast, setSelectedBroadcast] = useState<Broadcast | null>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Close on click outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const toggleOpen = () => setIsOpen(!isOpen);

    const handleNotificationClick = (broadcast: Broadcast) => {
        markAsRead(broadcast.$id);
        setSelectedBroadcast(broadcast);
        setIsOpen(false); // Close dropdown when opening modal
    };

    const getIcon = (type: string, className = "w-6 h-6") => {
        switch (type) {
            case 'alert': return <AlertTriangleIcon className={`${className} text-red-500`} />;
            case 'warning': return <AlertTriangleIcon className={`${className} text-amber-500`} />;
            default: return <MegaphoneIcon className={`${className} text-blue-500`} />;
        }
    };

    return (
        <>
            <div className="relative mr-2" ref={dropdownRef}>
                <button
                    onClick={toggleOpen}
                    className="relative p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors focus:outline-none"
                >
                    {/* Bell Icon */}
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>

                    {/* Badge */}
                    {unreadCount > 0 && (
                        <span className="absolute top-0 right-0 inline-flex items-center justify-center px-1.5 py-0.5 text-xs font-semibold leading-none text-white transform translate-x-1/4 -translate-y-1/4 bg-red-600 rounded-full">
                            {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                    )}
                </button>

                {/* Dropdown */}
                {isOpen && (
                    <div className="absolute right-0 mt-2 w-80 bg-surface dark:bg-slate-800 rounded-xl shadow-lg border border-border dark:border-slate-700 z-50 overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-surface-raised dark:bg-slate-700/50">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Notifications</h3>
                            {unreadCount > 0 && (
                                <button
                                    onClick={markAllAsRead}
                                    className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                                >
                                    <CheckIcon className="w-3 h-3" /> Mark all read
                                </button>
                            )}
                        </div>

                        <div className="max-h-96 overflow-y-auto">
                            {notifications.length === 0 ? (
                                <div className="p-8 text-center text-slate-500 text-sm">
                                    No notifications yet.
                                </div>
                            ) : (
                                notifications.map(n => (
                                    <div
                                        key={n.$id}
                                        onClick={() => handleNotificationClick(n)}
                                        className={`p-4 border-b border-slate-100 dark:border-slate-700 hover:bg-surface-hover dark:hover:bg-slate-700/50 transition-colors cursor-pointer flex gap-3
                                        ${unreadCount > 0 && !localStorage.getItem('printa_read_broadcasts')?.includes(n.$id) ? 'bg-blue-50/50 dark:bg-blue-900/10' : ''}`}
                                    >
                                        <div className="flex-shrink-0 mt-1">{getIcon(n.type, "w-5 h-5")}</div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm text-slate-800 dark:text-slate-200 truncate font-medium">
                                                {n.message}
                                            </p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex justify-between">
                                                <span>{new Date(n.$createdAt).toLocaleDateString()}</span>
                                                <span className="text-blue-500 hover:underline">Read more</span>
                                            </p>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Detail Modal */}
            {selectedBroadcast && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-surface dark:bg-slate-900 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-border dark:border-slate-700 animate-in fade-in zoom-in duration-200">
                        {/* Modal Header */}
                        <div className={`px-6 py-4 flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 
                            ${selectedBroadcast.type === 'alert' ? 'bg-red-50 dark:bg-red-900/20' :
                                selectedBroadcast.type === 'warning' ? 'bg-amber-50 dark:bg-amber-900/20' : 'bg-surface-raised dark:bg-slate-800/50'}`}>
                            {getIcon(selectedBroadcast.type, "w-6 h-6")}
                            <h3 className="text-lg font-semibold text-slate-900 dark:text-white capitalize">
                                System {selectedBroadcast.type}
                            </h3>
                            <button
                                onClick={() => setSelectedBroadcast(null)}
                                className="ml-auto p-1 rounded-full hover:bg-black/10 dark:hover:bg-surface-hover/10 transition"
                            >
                                <XIcon className="w-5 h-5 text-slate-500" />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-6">
                            <p className="text-slate-700 dark:text-slate-300 text-base leading-relaxed whitespace-pre-wrap">
                                {selectedBroadcast.message}
                            </p>

                            <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                                <button
                                    onClick={() => setSelectedBroadcast(null)}
                                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg font-medium transition"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};
