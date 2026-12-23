import React from 'react';
import { useAuth } from '../hooks/useAuth';
import { LogoNavbar } from './Logo';
import NigerianTime from './NigerianTime';
import ThemeToggleButton from './ThemeToggleButton';
import { NotificationCenter } from './NotificationCenter';

const Header: React.FC<{ onInk?: boolean }> = ({ onInk }) => {
    const { user, signOut } = useAuth();

    return (
        <header className={`no-print ${onInk ? 'relative z-40' : 'sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90'}`}>
            <div className="max-w-5xl mx-auto px-4 sm:px-8">
                <div className="flex justify-between items-center h-16">
                    <LogoNavbar onInk={onInk} />
                    <div className="flex items-center gap-1 sm:gap-2">
                        {user && (
                            <span className={`hidden md:inline text-[13px] font-mono mr-2 num ${onInk ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>
                                <NigerianTime />
                            </span>
                        )}
                        <ThemeToggleButton onInk={onInk} />
                        {user && (
                            <>
                                <span className={onInk ? 'text-slate-300 [&_button]:text-slate-300 [&_button:hover]:bg-white/10' : ''}><NotificationCenter /></span>
                                <button onClick={() => signOut()} className={`btn btn-sm ml-1 ${onInk ? 'btn-on-ink' : 'btn-secondary'}`}>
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
