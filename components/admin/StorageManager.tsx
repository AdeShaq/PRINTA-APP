import React, { useEffect, useState } from 'react';
import { useAdmin } from '../../contexts/AdminContext';
import { getStorageFiles, deleteStorageFile } from '../../services/admin';
import { Models } from 'appwrite';
import { TrashIcon, UploadCloudIcon, RefreshCwIcon, CheckCircleIcon, XIcon, DownloadIcon, AlertTriangleIcon } from '../../components/icons';
import toast from 'react-hot-toast';

const StorageManager: React.FC = () => {
    const { admin } = useAdmin();
    const [files, setFiles] = useState<Models.File[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isDeleting, setIsDeleting] = useState(false);

    const loadFiles = async () => {
        setLoading(true);
        try {
            const response = await getStorageFiles(100);
            setFiles(response.files);
        } catch (error) {
            toast.error("Failed to load storage files");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadFiles();
    }, []);

    const toggleSelect = (id: string) => {
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setSelectedIds(newSet);
    };

    const toggleSelectAll = () => {
        if (selectedIds.size === files.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(files.map(f => f.$id)));
        }
    };

    const handleDelete = async (id: string) => {
        if (!admin) return;
        if (!window.confirm("Delete this file permanently?")) return;

        try {
            await deleteStorageFile(id, admin.name);
            toast.success("File deleted");
            setFiles(current => current.filter(f => f.$id !== id));
            if (selectedIds.has(id)) toggleSelect(id);
        } catch (error: any) {
            if (error.message?.includes('authorized') || error.code === 401) {
                toast.error("Permission Denied: Enable 'Any' (Guest) DELETE permissions for 'Storage' in Appwrite Console.", { duration: 6000 });
            } else {
                toast.error("Failed to delete file");
            }
        }
    };

    const handleBulkDelete = async () => {
        if (!admin || selectedIds.size === 0) return;
        if (!window.confirm(`Permanently delete ${selectedIds.size} selected files?`)) return;

        setIsDeleting(true);
        let successCount = 0;
        try {
            // Sequential delete to avoid overwhelming API or parallel if supported well
            const idsToDelete: string[] = Array.from(selectedIds);
            for (const id of idsToDelete) {
                await deleteStorageFile(id, admin.name);
                successCount++;
            }
            toast.success(`${successCount} files deleted`);
            setFiles(current => current.filter(f => !selectedIds.has(f.$id)));
            setSelectedIds(new Set());
        } catch (error) {
            toast.error(`Error during bulk delete. Deleted ${successCount} files.`);
            // Reload to sync state
            loadFiles();
        } finally {
            setIsDeleting(false);
        }
    };

    const handleClearAll = async () => {
        if (!admin) return;
        const confirm1 = window.confirm("WARNING: This will delete ALL visible files in the bucket.");
        if (!confirm1) return;
        const confirm2 = window.confirm("Are you absolutely sure? This cannot be undone.");
        if (!confirm2) return;

        setIsDeleting(true);
        try {
            let deleted = 0;
            for (const file of files) {
                await deleteStorageFile(file.$id, admin.name);
                deleted++;
            }
            toast.success(`Bucket cleared. ${deleted} files removed.`);
            setFiles([]);
            setSelectedIds(new Set());
        } catch (error) {
            toast.error("Error clearing bucket");
            loadFiles();
        } finally {
            setIsDeleting(false);
        }
    };

    const formatSize = (bytes: number) => {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <UploadCloudIcon className="w-8 h-8 text-blue-500" />
                        Storage Manager
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm">Manage user uploads and Printa assets.</p>
                </div>
                <div className="flex gap-2">
                    {selectedIds.size > 0 && (
                        <button
                            onClick={handleBulkDelete}
                            disabled={isDeleting}
                            className="flex items-center gap-2 px-4 py-2 bg-red-100 text-red-700 hover:bg-red-200 rounded-lg transition"
                        >
                            <TrashIcon className="w-4 h-4" />
                            Delete Selected ({selectedIds.size})
                        </button>
                    )}
                    <button
                        onClick={handleClearAll}
                        disabled={isDeleting || files.length === 0}
                        className="flex items-center gap-2 px-4 py-2 border border-red-200 text-red-600 hover:bg-red-50 rounded-lg transition"
                        title="Delete All Files"
                    >
                        <AlertTriangleIcon className="w-4 h-4" />
                        Clear All
                    </button>
                    <button
                        onClick={loadFiles}
                        disabled={loading}
                        className="p-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                    >
                        <RefreshCwIcon className={`w-5 h-5 text-slate-600 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                        <thead className="bg-slate-50 dark:bg-slate-700/50">
                            <tr>
                                <th className="px-6 py-3 text-left">
                                    <input
                                        type="checkbox"
                                        checked={files.length > 0 && selectedIds.size === files.length}
                                        onChange={toggleSelectAll}
                                        className="rounded text-blue-600 focus:ring-blue-500"
                                    />
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">File Name</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Size</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Type</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Uploaded</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                            {loading && files.length === 0 ? (
                                <tr><td colSpan={6} className="p-8 text-center text-slate-500">Scanning bucket...</td></tr>
                            ) : files.length === 0 ? (
                                <tr><td colSpan={6} className="p-8 text-center text-slate-500">Bucket is empty.</td></tr>
                            ) : (
                                files.map((file) => (
                                    <tr key={file.$id} className={`hover:bg-slate-50 dark:hover:bg-slate-700/30 ${selectedIds.has(file.$id) ? 'bg-blue-50 dark:bg-blue-900/10' : ''}`}>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.has(file.$id)}
                                                onChange={() => toggleSelect(file.$id)}
                                                className="rounded text-blue-600 focus:ring-blue-500"
                                            />
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center">
                                                <div className="h-8 w-8 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-center mr-3 text-slate-500">
                                                    <DownloadIcon className="w-4 h-4" />
                                                </div>
                                                <span className="text-sm font-medium text-slate-900 dark:text-white max-w-xs truncate" title={file.name}>
                                                    {file.name}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 font-mono">
                                            {formatSize(file.sizeOriginal)}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                                            {file.mimeType}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                                            {new Date(file.$createdAt).toLocaleDateString()}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                            <button
                                                onClick={() => handleDelete(file.$id)}
                                                className="text-slate-400 hover:text-red-600 p-2"
                                                title="Delete File"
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

            <div className="text-xs text-slate-400 text-center">
                Showing last {files.length} uploads. Pro-tip: Select multiple files to bulk delete.
            </div>
        </div>
    );
};

export default StorageManager;
