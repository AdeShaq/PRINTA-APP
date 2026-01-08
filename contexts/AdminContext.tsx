import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import { AdminUser, authenticateAdmin, logAdminAction } from '../services/admin';
import toast from 'react-hot-toast';

interface AdminContextType {
    admin: AdminUser | null;
    loading: boolean;
    login: (name: string, code: string) => Promise<boolean>;
    logout: () => void;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export const AdminProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [admin, setAdmin] = useState<AdminUser | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Check local storage for existing session
        const storedAdmin = localStorage.getItem('printa_admin_session');
        if (storedAdmin) {
            try {
                setAdmin(JSON.parse(storedAdmin));
            } catch (e) {
                console.error("Failed to parse admin session", e);
                localStorage.removeItem('printa_admin_session');
            }
        }
        setLoading(false);
    }, []);

    const login = async (name: string, code: string): Promise<boolean> => {
        setLoading(true);
        try {
            const user = await authenticateAdmin(name, code);
            if (user) {
                setAdmin(user);
                localStorage.setItem('printa_admin_session', JSON.stringify(user));
                toast.success(`Welcome back, ${user.name}`);
                return true;
            } else {
                toast.error("Invalid credentials.");
                return false;
            }
        } catch (error) {
            console.error("Login Error", error);
            toast.error("An error occurred during login.");
            return false;
        } finally {
            setLoading(false);
        }
    };

    const logout = () => {
        if (admin) {
            logAdminAction(admin.name, 'LOGOUT', 'System', 'Admin logged out').catch(console.error);
        }
        setAdmin(null);
        localStorage.removeItem('printa_admin_session');
        toast.success("Logged out successfully.");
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
