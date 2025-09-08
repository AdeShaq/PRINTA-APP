import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { LogoNavbar } from './Logo';

const NigerianTime: React.FC = () => {
    const [time, setTime] = useState(new Date());

    useEffect(() => {
        const timerId = setInterval(() => {
            setTime(new Date());
        }, 1000);

        return () => {
            clearInterval(timerId);
        };
    }, []);

    const options: Intl.DateTimeFormatOptions = {
        timeZone: 'Africa/Lagos',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
    };

    return (
        <div className="text-sm font-medium text-slate-600 hidden sm:block">
            {time.toLocaleString('en-US', options)}
        </div>
    );
};

const Header: React.FC = () => {
    const { user, signOut } = useAuth();

    return (
        <header className="bg-white shadow-sm sticky top-0 z-40">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    <div className="flex items-center gap-x-4">
                        <LogoNavbar className="h-8 w-auto" />
                    </div>
                    <div className="flex items-center gap-x-4">
                        <NigerianTime />
                        {user && (
                            <button
                                onClick={signOut}
                                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500"
                            >
                                Sign Out
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
};

export default Header;