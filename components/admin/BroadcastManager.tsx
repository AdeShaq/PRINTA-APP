import React, { useEffect, useState } from 'react';
import { useAdmin } from '../../contexts/AdminContext';
import { getBroadcasts, sendBroadcast, expireBroadcast } from '../../services/admin';
import { Models } from 'appwrite'; // Import Models types
import { MegaphoneIcon, TrashIcon, CheckCircleIcon, AlertTriangleIcon, InfoIcon, SendIcon } from '../../components/icons';
import toast from 'react-hot-toast';

// Define the shape of a Broadcast document
interface Broadcast extends Models.Document { // Extend Models.Document
    message: string;
    type: 'info' | 'warning' | 'alert';
    active: boolean;
    expiresAt: string;
}

const BroadcastManager: React.FC = () => {
    const { admin } = useAdmin();
    const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [type, setType] = useState<'info' | 'warning' | 'alert'>('info');

    const loadBroadcasts = async () => {
        setLoading(true);
        try {
            const response = await getBroadcasts();
            setBroadcasts(response.documents as unknown as Broadcast[]);
        } catch (error) {
            toast.error("Failed to load broadcasts");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadBroadcasts();
    }, []);

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!message.trim() || !admin) return;

        try {
            await sendBroadcast(message, type);
            toast.success("Broadcast sent to all vendors!");
            setMessage('');
            loadBroadcasts();
        } catch (error: any) {
            console.error(error);
            if (error.message?.includes('authorized') || error.code === 401) {
                toast.error("Permission Denied: Master Admin is a virtual role. Please enable 'Any' (Guest) permissions in Appwrite Console for 'admin_broadcasts'.", { duration: 6000 });
            } else {
                toast.error(`Failed to send: ${error.message || "Unknown error"}`);
            }
        }
    };

    const handleExpire = async (id: string) => {
        if (!admin) return;
        if (!window.confirm("Stop showing this message?")) return;

        try {
            await expireBroadcast(id, admin.name);
            toast.success("Broadcast expired");
            setBroadcasts(current => current.map(b => b.$id === id ? { ...b, active: false } : b));
        } catch (error) {
            toast.error("Action failed");
        }
    };

    const getTypeColor = (t: string) => {
        if (t === 'alert') return 'bg-red-100 text-red-800 border-red-200';
        if (t === 'warning') return 'bg-amber-100 text-amber-800 border-amber-200';
        return 'bg-blue-100 text-blue-800 border-blue-200';
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <MegaphoneIcon className="w-8 h-8 text-blue-500" />
                    Megaphone (Broadcasts)
                </h1>
                <p className="text-slate-500 dark:text-slate-400 text-sm">Send global notifications to all vendor dashboards.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Compose Box */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h2 className="font-semibold text-lg mb-4 text-slate-900 dark:text-white">Compose New Message</h2>
                    <form onSubmit={handleSend} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Message Content</label>
                            <textarea
                                value={message}
                                onChange={e => setMessage(e.target.value)}
                                className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 min-h-[100px]"
                                placeholder="e.g., Platform maintenance scheduled for Sunday 2AM..."
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Severity Level</label>
                            <div className="flex gap-4">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input type="radio" name="type" value="info" checked={type === 'info'} onChange={() => setType('info')} />
                                    <span className="text-blue-600 dark:text-blue-400 font-medium">Info</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input type="radio" name="type" value="warning" checked={type === 'warning'} onChange={() => setType('warning')} />
                                    <span className="text-amber-600 dark:text-amber-400 font-medium">Warning</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input type="radio" name="type" value="alert" checked={type === 'alert'} onChange={() => setType('alert')} />
                                    <span className="text-red-600 dark:text-red-400 font-medium">Alert</span>
                                </label>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={!message.trim()}
                            className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <SendIcon className="w-4 h-4" />
                            Broadcast Now
                        </button>
                    </form>
                </div>

                {/* History / Active List */}
                <div className="space-y-4">
                    <h2 className="font-semibold text-lg text-slate-900 dark:text-white">Recent Broadcasts</h2>
                    {broadcasts.length === 0 ? (
                        <p className="text-slate-500 dark:text-slate-400 text-sm">No broadcasts found.</p>
                    ) : (
                        <div className="space-y-3">
                            {broadcasts.map(b => (
                                <div key={b.$id} className={`p-4 rounded-lg border flex justify-between items-start ${b.active ? getTypeColor(b.type) : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 grayscale'}`}>
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            {b.type === 'alert' && <AlertTriangleIcon className="w-4 h-4" />}
                                            {b.type === 'info' && <InfoIcon className="w-4 h-4" />}
                                            <span className="font-bold text-xs uppercase tracking-wider">{b.type}</span>
                                            {!b.active && <span className="text-xs bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded-full dark:text-slate-300">Expired</span>}
                                        </div>
                                        <p className="text-sm font-medium">{b.message}</p>
                                        <p className="text-xs opacity-70 mt-2">{new Date(b.$createdAt).toLocaleString()}</p>
                                    </div>
                                    {b.active && (
                                        <button
                                            onClick={() => handleExpire(b.$id)}
                                            className="text-current hover:opacity-70 p-1"
                                            title="Stop Broadcast"
                                        >
                                            <TrashIcon className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default BroadcastManager;
