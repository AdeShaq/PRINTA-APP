import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth';
import { LogoNavbar } from './Logo';
import NigerianTime from './NigerianTime';

const Header: React.FC = () => {
    const { user, signOut } = useAuth();
    const [open, setOpen] = useState(false);

    const doSignOut = async (everywhere: boolean) => {
        setOpen(false);
        try {
            await signOut(everywhere);
            if (everywhere) toast.success('Signed out on all devices.');
        } catch {
            toast.error('Could not sign out. Please try again.');
        }
    };

    return (
        <header className="sticky top-0 z-40 bg-white shadow-sm no-print">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    <LogoNavbar className="h-8 w-auto" />
                    {user && (
                        <div className="flex items-center gap-4">
                            <NigerianTime />
                            <div className="relative">
                                <button
                                    onClick={() => setOpen((o) => !o)}
                                    aria-haspopup="menu"
                                    aria-expanded={open}
                                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500"
                                >
                                    Account ▾
                                </button>
                                {open && (
                                    <div role="menu" className="absolute right-0 mt-2 w-56 rounded-md bg-white shadow-lg border border-slate-200 py-1 text-sm">
                                        <p className="px-4 py-2 text-xs text-slate-500 truncate" title={user.email}>{user.email}</p>
                                        <button role="menuitem" onClick={() => doSignOut(false)} className="block w-full text-left px-4 py-2 hover:bg-slate-100">Sign out</button>
                                        <button role="menuitem" onClick={() => doSignOut(true)} className="block w-full text-left px-4 py-2 hover:bg-slate-100">Sign out on all devices</button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Header;
