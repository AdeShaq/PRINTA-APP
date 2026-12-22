// Admin portal data access. Every call goes through the `api` Function (admin scope),
// which checks the caller's admin session and permissions and writes the audit
// log itself. Nothing here trusts the browser: there are no passwords or admin
// flags in this code, and admin "sessions" are real Appwrite sessions.

import { Query } from 'appwrite';
import {
    account, databases, callFunction, ApiError, resetSessionCaches,
    APPWRITE_DATABASE_ID, ADMIN_BROADCASTS_COLLECTION_ID,
} from './appwrite';
import { DEFAULTS } from '../shared/config.js';

// --- TYPES ---

export interface AdminUser {
    name: string;
    role: 'master' | 'developer' | 'support' | 'viewer';
    permissions: string[];
    isAuthenticated: boolean;
}

export interface AccessCode {
    assigneeName: string;
    role: string;
    permissions: string; // JSON string
    isActive?: boolean;
    code?: string;
}

export interface AdminLog {
    adminName: string;
    actionType: string;
    targetId: string;
    details: string;
    timestamp?: string;
}

export interface GlobalStats {
    totalPrinters: number;
    activeJobs: number;
    storageUsedGB: number;
    successRate: number;
    totalFiles: number;
}

export interface SystemHealth {
    status: 'healthy' | 'degraded' | 'down';
    latency: number;
    database: boolean;
    storage: boolean;
    timestamp: string;
    dailyActions: number;
    activeAdmins: number;
    clientInfo: {
        online: boolean;
        userAgent: string;
        platform: string;
    };
}

const adminApi = <T = any>(action: string, payload: Record<string, unknown> = {}) =>
    callFunction<T>(DEFAULTS.FN_API, { scope: 'admin', action, ...payload });

// --- AUTH ---

async function clearSession() {
    try {
        await account.deleteSession('current');
    } catch {
        // No session.
    }
    resetSessionCaches();
}

/** The signed-in admin, or null when the current session is not an admin's. */
export const getCurrentAdmin = async (): Promise<AdminUser | null> => {
    try {
        await account.get();
    } catch {
        return null;
    }
    try {
        const { admin } = await adminApi<{ admin: Omit<AdminUser, 'isAuthenticated'> }>('me');
        return { ...admin, isAuthenticated: true };
    } catch {
        return null;
    }
};

/**
 * Sign in to the admin portal.
 *  - Master admin: email + password of the Appwrite account labelled "admin" and "master".
 *  - Staff: name + 6-digit access code (checked by the server, rate limited).
 */
export const authenticateAdmin = async (nameOrEmail: string, passwordOrCode: string): Promise<AdminUser | null> => {
    await clearSession();
    if (nameOrEmail.includes('@')) {
        try {
            await account.createEmailPasswordSession(nameOrEmail.trim(), passwordOrCode);
        } catch (err: any) {
            if (err?.code === 429) throw new ApiError('Too many attempts. Please wait a few minutes.', 429);
            return null;
        }
    } else {
        let token: { userId: string; secret: string };
        try {
            token = await adminApi('login', { name: nameOrEmail, code: passwordOrCode });
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) return null;
            throw err;
        }
        await account.createSession(token.userId, token.secret);
    }
    const admin = await getCurrentAdmin();
    if (!admin) await clearSession(); // valid account, but not an admin
    return admin;
};

export const logoutAdmin = async () => {
    await clearSession();
};

/** Kept for compatibility: the server now writes every audit entry itself. */
export const logAdminAction = async (_adminName: string, _actionType: string, _targetId: string, _details: string) => {};

// --- DATA ---

export const getAdminLogs = async (limit = 100) => adminApi<{ documents: any[]; total: number }>('listLogs', { limit });

export const getAccessCodes = async () => adminApi<{ documents: any[]; total: number }>('listAccessCodes');

/** Create a delegated access code. The server generates the code and returns it once. */
export const createAccessCode = async (data: AccessCode): Promise<{ code: string }> => {
    let permissions: string[] = [];
    try {
        permissions = JSON.parse(data.permissions);
    } catch {
        permissions = [];
    }
    return adminApi<{ code: string }>('createAccessCode', { assigneeName: data.assigneeName, role: data.role, permissions });
};

export const fetchGlobalStats = async (): Promise<GlobalStats> => {
    const { stats } = await adminApi<{ stats: GlobalStats }>('stats');
    return stats;
};

export const getAllPrinters = async (limit = 100, offset = 0, search?: string) =>
    adminApi<{ documents: any[]; total: number }>('listPrinters', { limit, offset, search: search ?? '' });

export const togglePrinterStatus = async (printerId: string, action: 'verify' | 'suspend' | 'unsuspend', _adminName: string) => {
    await adminApi('setPrinterStatus', { printerId, statusAction: action });
};

export const sendBroadcast = async (message: string, type: 'info' | 'warning' | 'alert') => {
    const { broadcast } = await adminApi<{ broadcast: any }>('sendBroadcast', { message, type });
    return broadcast;
};

export const checkSystemHealth = async (): Promise<SystemHealth> => {
    const start = performance.now();
    const clientInfo = { online: navigator.onLine, userAgent: navigator.userAgent, platform: navigator.platform };
    try {
        const { health } = await adminApi<{ health: { database: boolean; storage: boolean; dailyActions: number; activeAdmins: number } }>('health');
        const latency = Math.round(performance.now() - start);
        let status: SystemHealth['status'] = 'healthy';
        if (!health.database || !health.storage) status = 'degraded';
        if (!health.database && !health.storage) status = 'down';
        if (!clientInfo.online) status = 'down';
        if (latency > 3000 && status === 'healthy') status = 'degraded';
        return { status, latency, ...health, timestamp: new Date().toISOString(), clientInfo };
    } catch {
        return {
            status: 'down', latency: 0, database: false, storage: false, timestamp: new Date().toISOString(),
            dailyActions: 0, activeAdmins: 0, clientInfo,
        };
    }
};

export const getStorageFiles = async (limit = 50, offset = 0) => adminApi<{ files: any[]; total: number }>('listFiles', { limit, offset });

export const deleteStorageFile = async (fileId: string, _adminName: string) => {
    await adminApi('deleteFile', { fileId });
};

/** Active broadcasts are readable by any signed-in user (printers see them as notifications). */
export const getBroadcasts = async (limit = 20) => {
    return databases.listDocuments(APPWRITE_DATABASE_ID, ADMIN_BROADCASTS_COLLECTION_ID, [Query.orderDesc('$createdAt'), Query.limit(limit)]);
};

export const expireBroadcast = async (broadcastId: string, _adminName: string) => {
    await adminApi('expireBroadcast', { broadcastId });
};

export const exportData = async (type: 'printers' | 'jobs' | 'logs') => {
    const { rows } = await adminApi<{ rows: Record<string, unknown>[] }>('exportData', { type });
    if (rows.length === 0) return false;

    // CSV, with formula-injection protection for spreadsheet apps.
    const cell = (v: unknown) => {
        let text = String(v ?? '');
        if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
        return `"${text.replace(/"/g, '""')}"`;
    };
    const headers = Object.keys(rows[0]);
    const csv = [headers.join(','), ...rows.map((row) => headers.map((h) => cell(row[h])).join(','))].join('\n');

    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `printa_export_${type}_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
};

export const deleteAccessCode = async (codeId: string, _adminName: string) => {
    await adminApi('deleteAccessCode', { codeId });
};

export const toggleAccessCode = async (codeId: string, _currentStatus: boolean, _adminName: string) => {
    await adminApi('toggleAccessCode', { codeId });
};
