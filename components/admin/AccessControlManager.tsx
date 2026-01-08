import React, { useEffect, useState } from 'react';
import { useAdmin } from '../../contexts/AdminContext';
import { getAccessCodes, createAccessCode, deleteAccessCode, toggleAccessCode, AccessCode } from '../../services/admin';
import { ShieldCheckIcon, TrashIcon, UserIcon, CheckCircleIcon, XIcon, PlusIcon } from '../../components/icons';
import { Models } from 'appwrite';
import toast from 'react-hot-toast';

interface AccessCodeDoc extends Models.Document {
    code: string;
    assigneeName: string;
    role: string;
    permissions: string; // JSON
    isActive: boolean;
}

const AVAILABLE_PERMISSIONS = [
    { id: 'dashboard', label: 'View Dashboard' },
    { id: 'vendors', label: 'Manage Vendors' },
    { id: 'health', label: 'System Health' },
    { id: 'storage', label: 'Storage Manager' },
    { id: 'broadcasts', label: 'Broadcasts' },
    { id: 'logs', label: 'Audit Logs' },
    { id: 'export', label: 'Data Export' },
];

const AccessControlManager: React.FC = () => {
    const { admin } = useAdmin();
    const [codes, setCodes] = useState<AccessCodeDoc[]>([]);
    const [visibleCodeId, setVisibleCodeId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);

    // Form State
    const [newName, setNewName] = useState('');
    const [newRole, setNewRole] = useState('viewer');
    const [newPermissions, setNewPermissions] = useState<string[]>(['dashboard']);

    const loadCodes = async () => {
        setLoading(true);
        try {
            const response = await getAccessCodes();
            setCodes(response.documents as unknown as AccessCodeDoc[]);
        } catch (error) {
            toast.error("Failed to load access codes");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadCodes();
    }, []);

    // Security Guard: Only Master Admin can see this page content
    if (admin?.role !== 'master') {
        return (
            <div className="p-8 text-center text-slate-500">
                <ShieldCheckIcon className="w-16 h-16 mx-auto mb-4 text-slate-300" />
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Access Denied</h2>
                <p>Only the Master Admin can manage access codes.</p>
            </div>
        );
    }

    const generateCode = () => {
        return Math.floor(100000 + Math.random() * 900000).toString();
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        const code = generateCode();

        // Basic validation
        if (!newName.trim()) {
            toast.error("Assignee Name is required");
            return;
        }

        try {
            await createAccessCode({
                code: String(code), // Ensure string
                assigneeName: newName,
                role: newRole,
                permissions: JSON.stringify(newPermissions),
                isActive: true
            });

            toast.success(`Access Code Created: ${code}`);
            setNewName('');
            setNewPermissions(['dashboard']);
            setShowForm(false);
            loadCodes();
        } catch (error: any) {
            console.error("Creation failed:", error);
            toast.error(`Failed to create code: ${error.message || "Please try again."}`);
        }
    };

    const togglePermission = (id: string) => {
        setNewPermissions(prev =>
            prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
        );
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm("Permanently revoke this access code? This action cannot be undone.")) return;
        try {
            await deleteAccessCode(id, admin.name);
            toast.success("Code revoked successfully");
            setCodes(c => c.filter(x => x.$id !== id));
        } catch (error: any) {
            console.error("Revoke failed:", error);
            toast.error(`Failed to revoke: ${error.message || "Unknown error"}`);
        }
    };

    const handleToggle = async (doc: AccessCodeDoc) => {
        try {
            await toggleAccessCode(doc.$id, doc.isActive, admin.name);
            toast.success(doc.isActive ? "Access deactivated" : "Access activated");
            setCodes(c => c.map(x => x.$id === doc.$id ? { ...x, isActive: !x.isActive } : x));
        } catch (error: any) {
            console.error("Toggle failed:", error);
            toast.error(`Update failed: ${error.message || "Unknown error"}`);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <ShieldCheckIcon className="w-8 h-8 text-blue-500" />
                        Access Control
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm">Manage delegated admin access and permissions.</p>
                </div>
                <button
                    onClick={() => setShowForm(!showForm)}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition shadow-sm"
                >
                    <PlusIcon className="w-4 h-4" />
                    New Access Code
                </button>
            </div>

            {showForm && (
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-lg border border-blue-100 dark:border-slate-700 mb-6 animate-fadeIn">
                    <h3 className="font-bold text-lg mb-4 text-slate-900 dark:text-white">Grant New Access</h3>
                    <form onSubmit={handleCreate} className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium mb-1 text-slate-700 dark:text-slate-300">Assignee Name</label>
                                <input
                                    type="text"
                                    required
                                    value={newName}
                                    onChange={e => setNewName(e.target.value)}
                                    className="w-full p-2 border rounded-lg dark:bg-slate-900 dark:border-slate-600 text-slate-900 dark:text-white placeholder-slate-400"
                                    placeholder="e.g. John Developer"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1 text-slate-700 dark:text-slate-300">Role Label</label>
                                <select
                                    value={newRole}
                                    onChange={e => setNewRole(e.target.value)}
                                    className="w-full p-2 border rounded-lg dark:bg-slate-900 dark:border-slate-600 text-slate-900 dark:text-white"
                                >
                                    <option value="developer">Developer</option>
                                    <option value="support">Support Agent</option>
                                    <option value="viewer">Viewer</option>
                                    <option value="manager">Manager</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-2 text-slate-700 dark:text-slate-300">Permissions</label>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                {AVAILABLE_PERMISSIONS.map(p => (
                                    <label key={p.id} className="flex items-center gap-2 p-3 border rounded-lg cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 dark:border-slate-600 transition-colors">
                                        <input
                                            type="checkbox"
                                            checked={newPermissions.includes(p.id)}
                                            onChange={() => togglePermission(p.id)}
                                            className="rounded text-blue-600 focus:ring-blue-500"
                                        />
                                        <span className="text-sm text-slate-700 dark:text-slate-300">{p.label}</span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 pt-4">
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="px-4 py-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 rounded-lg"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-sm"
                            >
                                Generate Code
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                    <thead className="bg-slate-50 dark:bg-slate-700/50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Assignee</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Code</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Role</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Status</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        {loading ? (
                            <tr><td colSpan={5} className="p-8 text-center text-slate-500">Loading codes...</td></tr>
                        ) : codes.length === 0 ? (
                            <tr><td colSpan={5} className="p-8 text-center text-slate-500">No delegated access codes found.</td></tr>
                        ) : (
                            codes.map(code => (
                                <tr key={code.$id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="flex items-center gap-3">
                                            <div className="h-8 w-8 rounded-full bg-slate-200 dark:bg-slate-600 flex items-center justify-center font-bold text-slate-500">
                                                {code.assigneeName.charAt(0)}
                                            </div>
                                            <span className="font-medium text-slate-900 dark:text-white">{code.assigneeName}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap font-mono text-sm text-slate-700 dark:text-slate-300">
                                        <div className="flex items-center gap-2">
                                            <span>
                                                {visibleCodeId === code.$id
                                                    ? code.code
                                                    : `••••••••${code.code.slice(-2)}`}
                                            </span>
                                            {admin?.role === 'master' && (
                                                <button
                                                    onClick={() => setVisibleCodeId(visibleCodeId === code.$id ? null : code.$id)}
                                                    className="text-slate-400 hover:text-blue-500 dark:text-slate-500 dark:hover:text-blue-400 transition-colors"
                                                    title={visibleCodeId === code.$id ? "Hide Code" : "Show Code"}
                                                >
                                                    {visibleCodeId === code.$id ? (
                                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                                                    ) : (
                                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                                                    )}
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm capitalize text-slate-700 dark:text-slate-300">
                                        {code.role}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`px-2 py-0.5 inline-flex text-xs leading-5 font-semibold rounded-full border ${code.isActive ? 'bg-green-100 text-green-800 border-green-200 dark:bg-green-500/10 dark:text-green-400 dark:border-green-500/20' : 'bg-red-100 text-red-800 border-red-200 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/20'}`}>
                                            {code.isActive ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium flex justify-end gap-2">
                                        <button
                                            onClick={() => handleToggle(code)}
                                            className="text-slate-400 hover:text-blue-600 dark:text-slate-500 dark:hover:text-blue-400 transition-colors"
                                            title={code.isActive ? "Deactivate" : "Activate"}
                                        >
                                            {code.isActive ? <CheckCircleIcon className="w-5 h-5 text-green-500 dark:text-green-400" /> : <XIcon className="w-5 h-5" />}
                                        </button>
                                        <button
                                            onClick={() => handleDelete(code.$id)}
                                            className="text-slate-400 hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400 transition-colors"
                                            title="Revoke Permanently"
                                        >
                                            <TrashIcon className="w-5 h-5" />
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default AccessControlManager;
