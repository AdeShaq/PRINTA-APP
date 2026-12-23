import React from 'react';
import { useAuth } from '../hooks/useAuth';
import { LogoNavbar } from './Logo';
import NigerianTime from './NigerianTime';
import ThemeToggleButton from './ThemeToggleButton';
import { NotificationCenter } from './NotificationCenter';

const Header: React.FC = () => {
    const { user, signOut } = useAuth();

    return (
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 no-print">
            <div className="max-w-7xl mx-auto px-4 sm:px-8">
                <div className="flex justify-between items-center h-16">
                    <LogoNavbar />
                    <div className="flex items-center gap-1 sm:gap-2">
                        {user && (
                            <span className="hidden md:inline text-[13px] font-mono text-slate-500 dark:text-slate-400 mr-2 num">
                                <NigerianTime />
                            </span>
                        )}
                        <ThemeToggleButton />
                        {user && (
                            <>
                                <NotificationCenter />
                                <button onClick={() => signOut()} className="btn btn-secondary btn-sm ml-1">
                                    Sign out
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
};

export default Header;
