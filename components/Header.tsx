import React from 'react';
import { useAuth } from '../hooks/useAuth';
import { LogoNavbar } from './Logo';
import NigerianTimeClock from './NigerianTimeClock';

const Header: React.FC = () => {
    const { user, signOut } = useAuth();

    return (
        <header className="bg-white shadow-sm sticky top-0 z-50 w-full">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    <LogoNavbar className="h-8 w-auto" />
                    <div className="flex items-center gap-4">
                        <NigerianTimeClock />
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