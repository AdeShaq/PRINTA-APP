import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import { AdminUser, authenticateAdmin, getCurrentAdmin, logoutAdmin } from '../services/admin';
import toast from 'react-hot-toast';

interface AdminContextType {
    admin: AdminUser | null;
    loading: boolean;
    login: (name: string, code: string) => Promise<boolean>;
    logout: () => void;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

// The admin "session" is a real Appwrite session, checked by the server on every
// request. Nothing about admin access is stored in localStorage.
export const AdminProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [admin, setAdmin] = useState<AdminUser | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        localStorage.removeItem('printa_admin_session'); // left over from older versions
        getCurrentAdmin()
            .then(setAdmin)
            .finally(() => setLoading(false));
    }, []);

    const login = async (name: string, code: string): Promise<boolean> => {
        setLoading(true);
        try {
            const user = await authenticateAdmin(name, code);
            if (user) {
                setAdmin(user);
                toast.success(`Welcome back, ${user.name}`);
                return true;
            }
            toast.error('Invalid credentials.');
            return false;
        } catch (error: any) {
            console.error('Login Error', error);
            toast.error(error?.message || 'An error occurred during login.');
            return false;
        } finally {
            setLoading(false);
        }
    };

    const logout = () => {
        logoutAdmin().finally(() => {
            setAdmin(null);
            toast.success('Logged out successfully.');
        });
    };

    return (
        <AdminContext.Provider value={{ admin, loading, login, logout }}>
            {children}
        </AdminContext.Provider>
    );
};

export const useAdmin = () => {
    const context = useContext(AdminContext);
    if (context === undefined) {
        throw new Error('useAdmin must be used within an AdminProvider');
    }
    return context;
};
