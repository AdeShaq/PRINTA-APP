import React, { createContext, useContext, useEffect, useState } from 'react';
import { getBroadcasts } from '../services/admin';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth';

export interface Broadcast {
    $id: string;
    message: string;
    type: 'info' | 'warning' | 'alert';
    $createdAt: string;
    active: boolean;
}

interface NotificationContextType {
    notifications: Broadcast[];
    unreadCount: number;
    markAsRead: (id: string) => void;
    markAllAsRead: () => void;
    loading: boolean;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { user } = useAuth();
    const [notifications, setNotifications] = useState<Broadcast[]>([]);
    const [readIds, setReadIds] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);

    // Load read state from local storage on mount
    useEffect(() => {
        const stored = localStorage.getItem('printa_read_broadcasts');
        if (stored) {
            setReadIds(JSON.parse(stored));
        }
    }, []);

    const fetchNotifications = async (isPolling = false) => {
        if (!user) return; // Only fetch for logged in users

        try {
            const response = await getBroadcasts(20); // Get last 20
            const activeBroadcasts = response.documents.filter((doc: any) => doc.active) as unknown as Broadcast[];

            setNotifications(prev => {
                // Check for NEW notifications to trigger toast (only during polling, not initial load)
                if (isPolling) {
                    const newItems = activeBroadcasts.filter(n => !prev.find(p => p.$id === n.$id));
                    newItems.forEach(item => {
                        // Only toast if not already read (edge case) and genuinely new to this session fetch
                        if (!readIds.includes(item.$id)) {
                            // Sticky toast based on priority
                            const duration = item.type === 'alert' ? 8000 : 5000;
                            const icon = item.type === 'alert' ? '🚨' : item.type === 'warning' ? '⚠️' : '📢';
                            toast(`${icon} ${item.message}`, {
                                duration: duration,
                                position: 'top-right',
                                style: {
                                    border: '1px solid #E2E8F0',
                                    padding: '16px',
                                    color: '#1E293B',
                                },
                            });
                        }
                    });
                }
                return activeBroadcasts;
            });

        } catch (error) {
            console.warn("Failed to fetch broadcasts", error);
        } finally {
            setLoading(false);
        }
    };

    // Initial load
    useEffect(() => {
        fetchNotifications();
    }, [user]);

    // Polling every 60s
    useEffect(() => {
        if (!user) return;
        const interval = setInterval(() => {
            fetchNotifications(true);
        }, 60000);
        return () => clearInterval(interval);
    }, [user, readIds]); // Depend on readIds to ensure toast logic uses fresh state

    const markAsRead = (id: string) => {
        if (!readIds.includes(id)) {
            const newReadIds = [...readIds, id];
            setReadIds(newReadIds);
            localStorage.setItem('printa_read_broadcasts', JSON.stringify(newReadIds));
        }
    };

    const markAllAsRead = () => {
        const allIds = notifications.map(n => n.$id);
        const uniqueIds = Array.from(new Set([...readIds, ...allIds]));
        setReadIds(uniqueIds);
        localStorage.setItem('printa_read_broadcasts', JSON.stringify(uniqueIds));
    };

    const unreadCount = notifications.filter(n => !readIds.includes(n.$id)).length;

    return (
        <NotificationContext.Provider value={{ notifications, unreadCount, markAsRead, markAllAsRead, loading }}>
            {children}
        </NotificationContext.Provider>
    );
};

export const useNotifications = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error('useNotifications must be used within a NotificationProvider');
    }
    return context;
};
