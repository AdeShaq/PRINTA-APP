// Browser-side access to Appwrite.
//
// Security model (see SECURITY.md):
//  - Browsers never write profiles, jobs or receipts directly. Writes go through
//    the `api` Function (customer, printer and admin scopes), which validate input
//    server-side. The only direct writes are a printer updating status and
//    verification on their own jobs, and deleting them (row permissions allow nothing else).
//  - Uploaded files are private. Customers upload under an anonymous session;
//    the Function then makes each file readable by the printer only.
//  - Files are fetched with a short-lived JWT, never through a public URL.

import { Client, Account, Databases, Storage, ID, Functions, Query, Permission, Role, ExecutionMethod, type Models } from 'appwrite';
import { DEFAULTS } from '../shared/config.js';
import type { Printer, PrintJob } from '../types';
import { setCustomerSessionId } from './history';

const env = import.meta.env;
const APPWRITE_ENDPOINT = env.VITE_APPWRITE_ENDPOINT || DEFAULTS.APPWRITE_ENDPOINT;
const APPWRITE_PROJECT_ID = env.VITE_APPWRITE_PROJECT_ID || DEFAULTS.APPWRITE_PROJECT_ID;
export const APPWRITE_DATABASE_ID = env.VITE_APPWRITE_DATABASE_ID || DEFAULTS.APPWRITE_DATABASE_ID;
export const PRINTERS_COLLECTION_ID = DEFAULTS.PRINTERS_TABLE_ID;
export const PUBLIC_PROFILES_COLLECTION_ID = DEFAULTS.PUBLIC_PROFILES_TABLE_ID;
export const JOBS_COLLECTION_ID = DEFAULTS.JOBS_TABLE_ID;
export const RECEIPTS_COLLECTION_ID = DEFAULTS.RECEIPTS_TABLE_ID;
export const ADMIN_LOGS_COLLECTION_ID = DEFAULTS.ADMIN_LOGS_TABLE_ID;
export const ADMIN_BROADCASTS_COLLECTION_ID = DEFAULTS.ADMIN_BROADCASTS_TABLE_ID;
export const ADMIN_ACCESS_CODES_COLLECTION_ID = DEFAULTS.ADMIN_ACCESS_CODES_TABLE_ID;
export const UPLOADS_BUCKET_ID = env.VITE_UPLOADS_BUCKET_ID || DEFAULTS.UPLOADS_BUCKET_ID;

export const client = new Client();
client.setEndpoint(APPWRITE_ENDPOINT).setProject(APPWRITE_PROJECT_ID);

export const account = new Account(client);
export const databases = new Databases(client);
export const storage = new Storage(client);
const functions = new Functions(client);

// --- Functions -------------------------------------------------------------------

/** Error carrying per-field messages from a Function's validation. */
export class ApiError extends Error {
    status: number;
    fields?: Record<string, string>;
    constructor(message: string, status: number, fields?: Record<string, string>) {
        super(message);
        this.status = status;
        this.fields = fields;
    }
}

export async function callFunction<T = any>(functionId: string, payload: Record<string, unknown>): Promise<T> {
    let execution: Models.Execution;
    try {
        execution = await functions.createExecution(
            functionId, JSON.stringify(payload), false, '/', ExecutionMethod.POST, { 'content-type': 'application/json' },
        );
    } catch (err: any) {
        if (err?.code === 429) throw new ApiError('Too many requests. Please wait a moment and try again.', 429);
        if (err?.code === 401) throw new ApiError('Please reload the page and try again.', 401);
        throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
    }
    let data: any = {};
    try {
        data = execution.responseBody ? JSON.parse(execution.responseBody) : {};
    } catch {
        data = {};
    }
    if (execution.status === 'failed' || execution.responseStatusCode >= 400 || data.ok === false) {
        throw new ApiError(data.error || 'Something went wrong. Please try again.', execution.responseStatusCode || 500, data.details);
    }
    return data as T;
}

const customerApi = <T = any>(action: string, payload: Record<string, unknown> = {}) => callFunction<T>(DEFAULTS.FN_API, { scope: 'customer', action, ...payload });
const printerApi = <T = any>(action: string, payload: Record<string, unknown> = {}) => callFunction<T>(DEFAULTS.FN_API, { scope: 'printer', action, ...payload });

// --- Customer session ---------------------------------------------------------------

let customerSessionPromise: Promise<string> | null = null;

/**
 * Customers do not create accounts. An anonymous Appwrite session gives each
 * browser its own identity, so uploads are private to it and rate limited.
 * Returns the session's user ID (a signed-in printer's own ID if one is signed in).
 */
export function ensureCustomerSession(): Promise<string> {
    if (!customerSessionPromise) {
        customerSessionPromise = (async () => {
            try {
                const me = await account.get();
                return me.$id;
            } catch {
                const session = await account.createAnonymousSession();
                return session.userId;
            }
        })()
            .then((id) => {
                setCustomerSessionId(id);
                return id;
            })
            .catch((err) => {
                customerSessionPromise = null;
                throw err;
            });
    }
    return customerSessionPromise;
}

/** Forget cached session state (after sign-in or sign-out changes the session). */
export function resetSessionCaches() {
    customerSessionPromise = null;
    cachedJwt = null;
}

// --- Printer profiles -----------------------------------------------------------------

function toPrinter(doc: any, pub?: any): Printer {
    return {
        uid: doc.uid ?? doc.$id,
        fullName: doc.fullName ?? '',
        email: doc.email ?? '',
        phoneNumber: doc.phoneNumber ?? '',
        businessAddress: doc.businessAddress ?? '',
        bankName: doc.bankName ?? '',
        accountNumber: doc.accountNumber ?? '',
        accountName: doc.accountName ?? pub?.accountName ?? '',
        hasSeenTour: doc.hasSeenTour === true,
        printerCode: doc.printerCode ?? pub?.printerCode,
        status: doc.status ?? pub?.status ?? undefined,
        bankDetailsUpdatedAt: pub?.bankDetailsUpdatedAt ?? null,
    };
}

/** The signed-in printer's own profile (private row). */
export const getPrinter = async (uid: string): Promise<Printer | null> => {
    try {
        const doc = await databases.getDocument(APPWRITE_DATABASE_ID, PRINTERS_COLLECTION_ID, uid);
        return toPrinter(doc);
    } catch (err: any) {
        if (err?.code !== 404) throw new Error('Failed to fetch printer profile.');
    }
    // Profiles created by older versions used random row IDs.
    try {
        const response = await databases.listDocuments(APPWRITE_DATABASE_ID, PRINTERS_COLLECTION_ID, [Query.equal('uid', uid), Query.limit(1)]);
        return response.documents.length > 0 ? toPrinter(response.documents[0]) : null;
    } catch {
        throw new Error('Failed to fetch printer profile.');
    }
};

/** What customers see: the public profile. Payment details always come from here, never from a link. */
export const getPublicPrinter = async (uid: string): Promise<Printer | null> => {
    try {
        const doc = await databases.getDocument(APPWRITE_DATABASE_ID, PUBLIC_PROFILES_COLLECTION_ID, uid);
        return toPrinter({ ...doc, uid: doc.$id }, doc);
    } catch (err: any) {
        if (err?.code === 404) return null;
        throw new Error('Failed to fetch printer profile.');
    }
};

export const getPrinterByCode = async (printerCode: string): Promise<Printer | null> => {
    try {
        const response = await databases.listDocuments(
            APPWRITE_DATABASE_ID, PUBLIC_PROFILES_COLLECTION_ID, [Query.equal('printerCode', printerCode), Query.limit(1)],
        );
        if (response.documents.length === 0) return null;
        const doc = response.documents[0];
        return toPrinter({ ...doc, uid: doc.$id }, doc);
    } catch (error) {
        console.error('Error fetching printer by code:', error);
        throw new Error('Failed to look up printer code.');
    }
};

export type ProfileFields = Pick<Printer, 'fullName' | 'phoneNumber' | 'businessAddress' | 'bankName' | 'accountNumber'> & { accountName?: string };

/** Create the profile right after sign-up. The printer code is generated by the server. */
export const createPrinterProfile = async (profile: ProfileFields, acceptTerms: boolean): Promise<Printer> => {
    const result = await printerApi<{ profile: Printer }>('saveProfile', { profile, acceptTerms });
    return result.profile;
};

export const updatePrinter = async (current: Printer, data: Partial<ProfileFields>): Promise<Printer> => {
    const profile: ProfileFields = {
        fullName: data.fullName ?? current.fullName,
        phoneNumber: data.phoneNumber ?? current.phoneNumber,
        businessAddress: data.businessAddress ?? current.businessAddress,
        bankName: data.bankName ?? current.bankName,
        accountNumber: data.accountNumber ?? current.accountNumber,
        accountName: data.accountName ?? current.accountName ?? '',
    };
    const result = await printerApi<{ profile: Printer }>('saveProfile', { profile });
    return result.profile;
};

export const updateUserTourStatus = async (_uid: string, hasSeenTour: boolean): Promise<void> => {
    await printerApi('setTourSeen', { hasSeenTour });
};

export const submitAppeal = async (_printerId: string, _printerName: string, appealMessage: string) => {
    return printerApi('appeal', { message: appealMessage });
};

export const deleteMyAccount = async (): Promise<void> => {
    await printerApi('deleteAccount', { confirm: 'DELETE' });
};

// --- Jobs -------------------------------------------------------------------------------

export function toPrintJob(doc: any): PrintJob {
    return {
        id: doc.$id,
        createdAt: doc.$createdAt,
        expiresAt: doc.expiresAt,
        customerName: doc.customerName,
        fileName: doc.fileName,
        fileUrl: doc.fileUrl,
        fileId: doc.fileId,
        printerId: doc.printerId,
        status: doc.status,
        jobType: doc.jobType,
        jobDescription: doc.jobDescription ?? undefined,
        pickupTime: doc.pickupTime ?? undefined,
        customerContact: doc.customerContact ?? undefined,
        customerId: doc.customerId,
        verificationStatus: doc.verificationStatus ?? undefined,
        verificationCode: doc.verificationCode ?? undefined,
        customerPhotoId: doc.customerPhotoId ?? undefined,
        customerPhotoUrl: doc.customerPhotoUrl ?? undefined,
        mimeType: doc.mimeType ?? undefined,
    };
}

/** Every job addressed to this printer (paginated past Appwrite's 25-row default). */
export const listJobs = async (printerId: string): Promise<PrintJob[]> => {
    const all: PrintJob[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < 50; page++) {
        const queries = [Query.equal('printerId', printerId), Query.orderDesc('$createdAt'), Query.limit(100)];
        if (cursor) queries.push(Query.cursorAfter(cursor));
        const response = await databases.listDocuments(APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID, queries);
        all.push(...response.documents.map(toPrintJob));
        if (response.documents.length < 100) break;
        cursor = response.documents[response.documents.length - 1].$id;
    }
    return all;
};

/** Upload a file privately: only this browser's session can see it until a Function hands it over. */
export const uploadFileToStorage = async (file: File, onUploadProgress?: (progress: any) => void) => {
    const ownerId = await ensureCustomerSession();
    return storage.createFile(
        UPLOADS_BUCKET_ID,
        ID.unique(),
        file,
        [Permission.read(Role.user(ownerId)), Permission.delete(Role.user(ownerId))],
        onUploadProgress,
    );
};

/** Create the job for an uploaded file. The server checks the file and the printer. */
export const createJobDocument = async (
    printerId: string,
    customerName: string,
    _file: File,
    fileResponse: { $id: string },
    jobDetails: { jobType: 'On-Site' | 'Remote'; jobDescription?: string; pickupTime?: string; customerContact?: string },
    acceptedTerms = true,
) => {
    const result = await customerApi<{ jobIds: string[] }>('submitJob', {
        printerId, customerName, fileIds: [fileResponse.$id], acceptedTerms, ...jobDetails,
    });
    return { $id: result.jobIds[0] };
};

export const updateJobStatus = async (jobId: string, status: 'pending' | 'completed'): Promise<void> => {
    await databases.updateDocument(APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID, jobId, { status });
};

export const setJobVerified = async (jobId: string): Promise<void> => {
    try {
        await databases.updateDocument(APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID, jobId, { verificationStatus: 'verified' });
    } catch (error: any) {
        // The column's enum values were created with quotes ("'verified'"); accept either form.
        if (error.message?.includes('invalid format') || error.message?.includes('must be one of')) {
            await databases.updateDocument(APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID, jobId, { verificationStatus: "'verified'" });
        } else {
            throw error;
        }
    }
};

/** Attach the customer's identity photo to their remote jobs. Returns the pickup code the server generated. */
export const submitVerification = async (jobIds: string[], photoId: string): Promise<string> => {
    const result = await customerApi<{ code: string }>('submitVerification', { jobIds, photoId });
    return result.code;
};

export const updateMultipleJobsStatuses = async (jobIds: string[], status: 'pending' | 'completed'): Promise<void> => {
    if (jobIds.length === 0) return;
    const results = await Promise.allSettled(jobIds.map((id) => updateJobStatus(id, status)));
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed) throw new Error(`${failed} of ${jobIds.length} jobs could not be updated.`);
};

const deleteFileIfAny = async (fileId?: string | null) => {
    if (!fileId) return;
    try {
        await storage.deleteFile(UPLOADS_BUCKET_ID, fileId);
    } catch (error: any) {
        if (error?.code !== 404) console.error('Error deleting file:', error);
    }
};

export const deleteJob = async (job: PrintJob): Promise<void> => {
    await deleteFileIfAny(job.fileId);
    await deleteFileIfAny(job.customerPhotoId);
    await databases.deleteDocument(APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID, job.id);
};

export const deleteMultipleJobs = async (jobs: PrintJob[]): Promise<void> => {
    if (jobs.length === 0) return;
    await Promise.allSettled(jobs.map(deleteJob));
};

// --- Payments -------------------------------------------------------------------------

export const requestPayment = async (jobId: string, _printerId: string, _customerName: string, _customerId: string, amount: number, _printerName: string) => {
    const result = await printerApi<{ receipt: Models.Document }>('requestPayment', { jobId, amount });
    return result.receipt;
};

export const uploadReceipt = async (receiptId: string, file: File, onUploadProgress?: (progress: any) => void) => {
    const uploaded = await uploadFileToStorage(file, onUploadProgress);
    return customerApi('uploadReceipt', { receiptId, fileId: uploaded.$id });
};

export const confirmPayment = async (receiptId: string) => {
    const result = await printerApi<{ receipt: Models.Document }>('confirmPayment', { receiptId });
    return result.receipt;
};

export const getReceipt = async (receiptId: string) => {
    return databases.getDocument(APPWRITE_DATABASE_ID, RECEIPTS_COLLECTION_ID, receiptId);
};

export const listCustomerReceipts = async (customerId: string) => {
    return databases.listDocuments(APPWRITE_DATABASE_ID, RECEIPTS_COLLECTION_ID, [
        Query.equal('customerId', customerId), Query.orderDesc('$createdAt'), Query.limit(100),
    ]);
};

export const listPrinterReceipts = async (printerId: string) => {
    return databases.listDocuments(APPWRITE_DATABASE_ID, RECEIPTS_COLLECTION_ID, [
        Query.equal('printerId', printerId), Query.orderDesc('$createdAt'), Query.limit(100),
    ]);
};

// --- Files --------------------------------------------------------------------------------

let cachedJwt: { token: string; expires: number } | null = null;

async function getJwt(): Promise<string> {
    if (cachedJwt && cachedJwt.expires > Date.now()) return cachedJwt.token;
    const { jwt } = await account.createJWT();
    // Appwrite JWTs last 15 minutes; refresh well before that.
    cachedJwt = { token: jwt, expires: Date.now() + 10 * 60 * 1000 };
    return jwt;
}

/** Download a private file as a Blob, authenticated with a short-lived JWT. */
export async function fetchFileBlob(fileId: string, mimeType?: string): Promise<Blob> {
    const url = `${APPWRITE_ENDPOINT}/storage/buckets/${encodeURIComponent(UPLOADS_BUCKET_ID)}/files/${encodeURIComponent(fileId)}/download`;
    const response = await fetch(url, { headers: { 'X-Appwrite-Project': APPWRITE_PROJECT_ID, 'X-Appwrite-JWT': await getJwt() } });
    if (response.status === 404) throw new Error('This file has expired or was deleted.');
    if (!response.ok) throw new Error(`Download failed (${response.status}).`);
    const blob = await response.blob();
    return mimeType ? new Blob([blob], { type: mimeType }) : blob;
}

// --- Realtime -----------------------------------------------------------------------------
export const getJobsCollectionId = () => `databases.${APPWRITE_DATABASE_ID}.collections.${JOBS_COLLECTION_ID}.documents`;
export const getReceiptsCollectionId = () => `databases.${APPWRITE_DATABASE_ID}.collections.${RECEIPTS_COLLECTION_ID}.documents`;
