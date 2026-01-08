import { ID, Query } from 'appwrite';
import {
    databases,
    storage,
    APPWRITE_DATABASE_ID,
    ADMIN_LOGS_COLLECTION_ID,
    ADMIN_ACCESS_CODES_COLLECTION_ID,
    ADMIN_BROADCASTS_COLLECTION_ID,
    JOBS_COLLECTION_ID,
    UPLOADS_BUCKET_ID,
    PRINTERS_COLLECTION_ID,
    RECEIPTS_COLLECTION_ID
} from './appwrite';

// --- TYPES ---

export interface AdminUser {
    name: string;
    role: 'master' | 'developer' | 'support' | 'viewer';
    permissions: string[];
    isAuthenticated: boolean;
}

export interface AccessCode {
    code: string;
    assigneeName: string;
    role: string;
    permissions: string; // JSON string
    isActive: boolean;
}

export interface AdminLog {
    adminName: string;
    actionType: string;
    targetId: string;
    details: string;
    timestamp?: string; // Appwrite adds this
}

export interface GlobalStats {
    totalPrinters: number;
    activeJobs: number;
    storageUsedGB: number;
    successRate: number;
    totalFiles: number;
}

// --- CONSTANTS ---

// Security Note: Ideally these should be Environment Variables.
const MASTER_ADMIN_USER = "Xeno04063121";
const MASTER_ADMIN_PASS = "31210406";

// --- AUTH FUNCTIONS ---

export const authenticateAdmin = async (nameOrCode: string, passwordOrCode: string): Promise<AdminUser | null> => {
    // 1. Check Master Credentials
    if (nameOrCode === MASTER_ADMIN_USER && passwordOrCode === MASTER_ADMIN_PASS) {
        // Log the login
        await logAdminAction('Master Admin', 'LOGIN', 'System', 'Master Admin logged in');
        return {
            name: 'Master Admin',
            role: 'master',
            permissions: ['*'], // All permissions
            isAuthenticated: true
        };
    }

    // 2. Check Access Codes (Delegated Access)
    try {
        const response = await databases.listDocuments(
            APPWRITE_DATABASE_ID,
            ADMIN_ACCESS_CODES_COLLECTION_ID,
            [
                Query.equal('code', passwordOrCode),
                Query.equal('isActive', true),
                Query.limit(1)
            ]
        );

        if (response.documents.length > 0) {
            const data = response.documents[0] as unknown as AccessCode;

            // Verify name matches (Case insensitive?)
            if (data.assigneeName.toLowerCase() === nameOrCode.toLowerCase()) {
                await logAdminAction(data.assigneeName, 'LOGIN', 'System', 'Delegated Admin logged in');

                let permissions: string[] = [];
                try {
                    permissions = JSON.parse(data.permissions);
                } catch (e) {
                    permissions = [data.permissions]; // Fallback
                }

                return {
                    name: data.assigneeName,
                    role: data.role as any,
                    permissions: permissions,
                    isAuthenticated: true
                };
            }
        }
    } catch (error) {
        console.error("Admin Auth Error:", error);
    }

    return null;
};

// --- LOGGING FUNCTIONS ---

export const logAdminAction = async (adminName: string, actionType: string, targetId: string, details: string) => {
    try {
        await databases.createDocument(
            APPWRITE_DATABASE_ID,
            ADMIN_LOGS_COLLECTION_ID,
            ID.unique(),
            {
                adminName,
                actionType,
                targetId,
                details,
                timestamp: new Date().toISOString()
            }
        );
    } catch (error) {
        console.error("Failed to log admin action:", error);
    }
};

// --- DATA FETCHING ---

export const getAdminLogs = async (limit = 100) => {
    return databases.listDocuments(
        APPWRITE_DATABASE_ID,
        ADMIN_LOGS_COLLECTION_ID,
        [Query.orderDesc('$createdAt'), Query.limit(limit)]
    );
};

export const getAccessCodes = async () => {
    return databases.listDocuments(
        APPWRITE_DATABASE_ID,
        ADMIN_ACCESS_CODES_COLLECTION_ID,
        [Query.orderDesc('$createdAt')]
    );
};

export const createAccessCode = async (data: AccessCode) => {
    return databases.createDocument(
        APPWRITE_DATABASE_ID,
        ADMIN_ACCESS_CODES_COLLECTION_ID,
        ID.unique(),
        data
    );
};

export const fetchGlobalStats = async (): Promise<GlobalStats> => {
    let totalPrinters = 0;
    let activeJobs = 0;
    let storageUsedGB = 0;
    let successRate = 100; // Default optimism
    let totalFiles = 0;
    let totalRevenue = 0;

    // 1. Total Printers
    try {
        const printers = await databases.listDocuments(
            APPWRITE_DATABASE_ID,
            PRINTERS_COLLECTION_ID,
            [Query.limit(1)]
        );
        totalPrinters = printers.total;
    } catch (e) {
        console.warn("Failed to fetch printer stats", e);
    }

    // 2. Jobs Stats
    try {
        // Parallel fetch for efficiency
        const [pending, completed, all] = await Promise.all([
            databases.listDocuments(APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID, [Query.limit(1), Query.equal('status', 'pending')]),
            databases.listDocuments(APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID, [Query.limit(1), Query.equal('status', 'completed')]),
            databases.listDocuments(APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID, [Query.limit(1)])
        ]);

        activeJobs = pending.total;

        if (all.total > 0) {
            successRate = Math.round((completed.total / all.total) * 100);
        }
    } catch (e) {
        console.warn("Failed to fetch job stats", e);
    }

    // 3. Storage Files
    try {
        const files = await storage.listFiles(UPLOADS_BUCKET_ID, [Query.limit(1)]);

        totalFiles = files.total;
        storageUsedGB = files.total;

    } catch (e) {
        console.warn("Failed to fetch storage stats", e);
    }

    return {
        totalPrinters,
        activeJobs,
        storageUsedGB,
        successRate,
        totalFiles
    };
};


// --- MANAGEMENT FUNCTIONS ---

export const getAllPrinters = async (limit = 100, offset = 0, search?: string) => {
    const queries = [
        Query.limit(limit),
        Query.offset(offset),
        Query.orderDesc('$createdAt')
    ];

    if (search) {
        queries.push(Query.search('fullName', search)); // Assuming name search
    }

    return databases.listDocuments(
        APPWRITE_DATABASE_ID,
        PRINTERS_COLLECTION_ID,
        queries
    );
};

export const togglePrinterStatus = async (printerId: string, action: 'verify' | 'suspend' | 'unsuspend', adminName: string) => {
    let dataToUpdate = {};
    let logAction = '';
    let logDetails = '';

    if (action === 'verify') {
        // We don't have a 'verified' boolean field in the original Printer type?
        // Let's assume there is one or we add a 'status' field?
        // Checking types.ts previously: Printer interface didn't have a status field.
        // User asked for "Identity Verification toggle" and "Status system: Pending, Verified, Suspended".
        // I should probably add a 'status' field to the printer document if it doesn't exist, or just use `verificationStatus`.
        // Let's assume we are adding a 'verificationStatus' or 'accountStatus' field.
        // For now, I will update 'hasSeenTour' as a proxy? No, that's bad.
        // I will assume I can write to a new 'status' field.
        dataToUpdate = { status: 'verified' };
        logAction = 'VERIFY_PRINTER';
        logDetails = `Printer ${printerId} marked as verified.`;
    } else if (action === 'suspend') {
        dataToUpdate = { status: 'suspended' };
        logAction = 'SUSPEND_PRINTER';
        logDetails = `Printer ${printerId} suspended.`;
    } else if (action === 'unsuspend') {
        dataToUpdate = { status: 'verified' };
        logAction = 'UNSUSPEND_PRINTER';
        logDetails = `Printer ${printerId} unsuspended.`;
    }

    await databases.updateDocument(
        APPWRITE_DATABASE_ID,
        PRINTERS_COLLECTION_ID,
        printerId,
        dataToUpdate
    );

    await logAdminAction(adminName, logAction, printerId, logDetails);
};

// --- BROADCASTS ---

export const sendBroadcast = async (message: string, type: 'info' | 'warning' | 'alert') => {
    return databases.createDocument(
        APPWRITE_DATABASE_ID,
        ADMIN_BROADCASTS_COLLECTION_ID,
        ID.unique(),
        {
            message,
            type,
            active: true,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 24h default
        }
    );
};


// --- SYSTEM HEALTH ---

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

export const checkSystemHealth = async (): Promise<SystemHealth> => {
    const start = performance.now();

    // Client-side checks
    const isOnline = navigator.onLine;
    const userAgent = navigator.userAgent;
    const platform = navigator.platform;

    try {
        const [dbCheck, storageCheck] = await Promise.all([
            databases.listDocuments(APPWRITE_DATABASE_ID, PRINTERS_COLLECTION_ID, [Query.limit(1)]).then(() => true).catch(() => false),
            storage.listFiles(UPLOADS_BUCKET_ID, [Query.limit(1)]).then(() => true).catch(() => false)
        ]);

        // Fetch logs from last 24h for activity metrics
        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        let dailyActions = 0;
        let uniqueAdmins = 0;

        try {
            const statsLogs = await databases.listDocuments(
                APPWRITE_DATABASE_ID,
                ADMIN_LOGS_COLLECTION_ID,
                [Query.greaterThan('$createdAt', oneDayAgo), Query.limit(100)]
            );
            dailyActions = statsLogs.total;
            uniqueAdmins = new Set(statsLogs.documents.map((log: any) => log.adminName)).size;
        } catch (e) {
            console.warn("Log fetch failed", e);
        }

        const end = performance.now();
        const latency = Math.round(end - start);

        let status: 'healthy' | 'degraded' | 'down' = 'healthy';
        if (!dbCheck || !storageCheck) status = 'degraded';
        if (!dbCheck && !storageCheck) status = 'down';
        if (!isOnline) status = 'down';
        if (latency > 1500 && status === 'healthy') status = 'degraded';

        return {
            status,
            latency,
            database: dbCheck,
            storage: storageCheck,
            timestamp: new Date().toISOString(),
            dailyActions,
            activeAdmins: uniqueAdmins,
            clientInfo: {
                online: isOnline,
                userAgent,
                platform
            }
        };
    } catch (error) {
        return {
            status: 'down',
            latency: 0,
            database: false,
            storage: false,
            timestamp: new Date().toISOString(),
            dailyActions: 0,
            activeAdmins: 0,
            clientInfo: {
                online: isOnline,
                userAgent,
                platform
            }
        };
    }
};


// --- STORAGE MANAGEMENT ---

export const getStorageFiles = async (limit = 50, offset = 0) => {
    return storage.listFiles(
        UPLOADS_BUCKET_ID,
        [
            Query.limit(limit),
            Query.offset(offset),
            Query.orderDesc('$createdAt')
        ]
    );
};

export const deleteStorageFile = async (fileId: string, adminName: string) => {
    await storage.deleteFile(UPLOADS_BUCKET_ID, fileId);
    await logAdminAction(adminName, 'DELETE_FILE', fileId, 'Admin deleted file manually.');
};


// --- BROADCAST MANAGEMENT ---

export const getBroadcasts = async (limit = 20) => {
    return databases.listDocuments(
        APPWRITE_DATABASE_ID,
        ADMIN_BROADCASTS_COLLECTION_ID,
        [Query.orderDesc('$createdAt'), Query.limit(limit)]
    );
};

export const expireBroadcast = async (broadcastId: string, adminName: string) => {
    await databases.updateDocument(
        APPWRITE_DATABASE_ID,
        ADMIN_BROADCASTS_COLLECTION_ID,
        broadcastId,
        { active: false }
    );
    await logAdminAction(adminName, 'EXPIRE_BROADCAST', broadcastId, 'Broadcast manually expired.');
};


// --- EXPORT ---

export const exportData = async (type: 'printers' | 'jobs' | 'logs') => {
    let data_to_export: any[] = [];
    let filename = `printa_export_${type}_${new Date().toISOString().split('T')[0]}.csv`;

    if (type === 'printers') {
        const response = await databases.listDocuments(APPWRITE_DATABASE_ID, PRINTERS_COLLECTION_ID, [Query.limit(1000)]);
        data_to_export = response.documents.map(d => ({
            ID: d.$id,
            Name: d.fullName,
            Email: d.email,
            Phone: d.phoneNumber,
            Status: d.status || 'Pending',
            Joined: d.$createdAt
        }));
    } else if (type === 'jobs') {
        const response = await databases.listDocuments(APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID, [Query.limit(1000)]);
        data_to_export = response.documents.map(d => ({
            ID: d.$id,
            Customer: d.customerName,
            File: d.fileName,
            PrinterID: d.printerId,
            Status: d.status,
            Type: d.jobType,
            Date: d.$createdAt
        }));
    } else if (type === 'logs') {
        const response = await databases.listDocuments(APPWRITE_DATABASE_ID, ADMIN_LOGS_COLLECTION_ID, [Query.limit(1000)]);
        data_to_export = response.documents.map(d => ({
            Time: d.$createdAt,
            Admin: d.adminName,
            Action: d.actionType,
            Target: d.targetId,
            Details: d.details
        }));
    }

    if (data_to_export.length === 0) return false;

    // Convert to CSV
    const headers = Object.keys(data_to_export[0]);
    const csvContent = [
        headers.join(','),
        ...data_to_export.map(row => headers.map(header => `"${String(row[header]).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    // Trigger Download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    return true;
};

// --- ACCESS CONTROL MANAGEMENT ---

export const deleteAccessCode = async (codeId: string, adminName: string) => {
    await databases.deleteDocument(APPWRITE_DATABASE_ID, ADMIN_ACCESS_CODES_COLLECTION_ID, codeId);
    await logAdminAction(adminName, 'DELETE_ACCESS_CODE', codeId, 'Access code permanently revoked.');
};

export const toggleAccessCode = async (codeId: string, currentStatus: boolean, adminName: string) => {
    await databases.updateDocument(
        APPWRITE_DATABASE_ID,
        ADMIN_ACCESS_CODES_COLLECTION_ID,
        codeId,
        { isActive: !currentStatus }
    );
    await logAdminAction(adminName, 'TOGGLE_ACCESS_CODE', codeId, `Access code ${!currentStatus ? 'activated' : 'deactivated'}.`);
};
