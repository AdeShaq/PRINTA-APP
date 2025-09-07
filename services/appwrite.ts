import { Client, Account, Databases, Storage, ID, Query, Permission, Role } from 'appwrite';
import type { Printer, PrintJob } from '../types';

// --- INITIALIZATION ---
const APPWRITE_ENDPOINT = 'https://fra.cloud.appwrite.io/v1'; // Your Appwrite Endpoint
const APPWRITE_PROJECT_ID = '68bdcae500280a7b05b9'; // Your Appwrite Project ID
const APPWRITE_DATABASE_ID = '68bdcbba00286717ec0c';
const PRINTERS_COLLECTION_ID = 'printers';
const JOBS_COLLECTION_ID = 'jobs';
const UPLOADS_BUCKET_ID = '68bdd25b00119d90d776';

export const client = new Client();
client.setEndpoint(APPWRITE_ENDPOINT).setProject(APPWRITE_PROJECT_ID);

export const account = new Account(client);
export const databases = new Databases(client);
export const storage = new Storage(client);

// --- PRINTER FUNCTIONS ---

export const getPrinter = async (uid: string): Promise<Printer | null> => {
    try {
        const response = await databases.listDocuments(
            APPWRITE_DATABASE_ID,
            PRINTERS_COLLECTION_ID,
            [Query.equal('uid', uid), Query.limit(1)]
        );
        if (response.documents.length > 0) {
            const doc = response.documents[0];
            return {
                uid: doc.uid,
                fullName: doc.fullName,
                email: doc.email,
                phoneNumber: doc.phoneNumber,
                businessAddress: doc.businessAddress,
                bankName: doc.bankName,
                accountNumber: doc.accountNumber,
            };
        }
        return null;
    } catch (error) {
        console.error("Error fetching printer:", error);
        throw new Error('Failed to fetch printer profile.');
    }
};

export const createPrinterProfile = async (uid: string, email: string, printerData: Omit<Printer, 'uid' | 'email'>): Promise<void> => {
    try {
        await databases.createDocument(
            APPWRITE_DATABASE_ID,
            PRINTERS_COLLECTION_ID,
            ID.unique(),
            { ...printerData, uid, email },
            [
                Permission.read(Role.user(uid)),
                Permission.update(Role.user(uid)),
                Permission.delete(Role.user(uid)),
            ]
        );
    } catch (error) {
        console.error("Failed to create printer profile:", error);
        throw new Error("Could not create your profile. Please contact support.");
    }
};

export const updatePrinter = async (uid: string, data: Partial<Omit<Printer, 'uid' | 'email'>>): Promise<void> => {
    const printerProfile = await databases.listDocuments(
        APPWRITE_DATABASE_ID,
        PRINTERS_COLLECTION_ID,
        [Query.equal('uid', uid), Query.limit(1)]
    );

    if (printerProfile.documents.length === 0) {
        throw new Error("Printer profile not found to update.");
    }

    const documentId = printerProfile.documents[0].$id;

    await databases.updateDocument(
        APPWRITE_DATABASE_ID,
        PRINTERS_COLLECTION_ID,
        documentId,
        data
    );
};

// --- JOB FUNCTIONS ---

export const listJobs = async (printerId: string): Promise<PrintJob[]> => {
    const response = await databases.listDocuments(
        APPWRITE_DATABASE_ID,
        JOBS_COLLECTION_ID,
        [Query.equal('printerId', printerId), Query.orderDesc('$createdAt')]
    );
    return response.documents.map(doc => ({
        id: doc.$id,
        createdAt: doc.$createdAt,
        expiresAt: doc.expiresAt,
        customerName: doc.customerName,
        fileName: doc.fileName,
        fileUrl: doc.fileUrl,
        fileId: doc.fileId,
        printerId: doc.printerId,
        status: doc.status,
    }));
};

export const createJob = async (printerId: string, customerName: string, file: File): Promise<void> => {
    if (!printerId || !customerName || !file) {
        throw new Error("Missing required data to create a job.");
    }

    // 1. Upload file to Appwrite Storage
    // A guest user (unauthenticated customer) can only assign permissions to 'any' or 'guests'.
    // We explicitly grant read access to 'any' to satisfy this rule.
    const fileResponse = await storage.createFile(
        UPLOADS_BUCKET_ID,
        ID.unique(),
        file,
        [
            Permission.read(Role.any()) 
        ]
    );

    const fileId = fileResponse.$id;

    // 2. Get public URL for the uploaded file
    const fileUrl = storage.getFileView(UPLOADS_BUCKET_ID, fileId);

    // 3. Set an expiry date for 24 hours from now
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    // 4. Create job document in the database, securing it for the printer.
    await databases.createDocument(
        APPWRITE_DATABASE_ID,
        JOBS_COLLECTION_ID,
        ID.unique(),
        {
            printerId,
            customerName,
            fileName: file.name,
            fileId: fileId,
            // FIX: The type signature for `getFileView` indicates it returns a string, so accessing `.href` is incorrect.
            fileUrl: fileUrl,
            status: 'pending',
            expiresAt: expiresAt, // Add the expiry date to the document
        },
        [
            Permission.read(Role.user(printerId)),
            Permission.update(Role.user(printerId)),
            Permission.delete(Role.user(printerId)),
        ]
    );
};


export const updateJobStatus = async (jobId: string, status: 'pending' | 'completed'): Promise<void> => {
    await databases.updateDocument(
        APPWRITE_DATABASE_ID,
        JOBS_COLLECTION_ID,
        jobId,
        { status }
    );
};


export const updateMultipleJobsStatuses = async (jobIds: string[], status: 'pending' | 'completed'): Promise<void> => {
    if (jobIds.length === 0) return;
    const promises = jobIds.map(id => updateJobStatus(id, status));
    await Promise.all(promises);
};

export const deleteJob = async (job: PrintJob): Promise<void> => {
    // 1. Delete the file from Storage
    try {
        // Note: This may fail if the bucket permissions don't allow the user to delete.
        // The file will be orphaned, but the job entry is removed from the UI.
        await storage.deleteFile(UPLOADS_BUCKET_ID, job.fileId);
    } catch (error) {
        console.error("Error deleting from storage (it might have already been deleted or permissions are missing):", error);
    }
    // 2. Delete the job from the database
    await databases.deleteDocument(APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID, job.id);
};

export const deleteMultipleJobs = async (jobs: PrintJob[]): Promise<void> => {
    if (jobs.length === 0) return;
    // Note: File deletions may fail, see single deleteJob function notes.
    const deleteFilePromises = jobs.map(j => storage.deleteFile(UPLOADS_BUCKET_ID, j.fileId).catch(err => console.error(`Failed to delete file ${j.fileId}`, err)));
    const deleteDocPromises = jobs.map(j => databases.deleteDocument(APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID, j.id));

    await Promise.allSettled([...deleteFilePromises, ...deleteDocPromises]);
};

// --- REALTIME ---
export const getJobsCollectionId = () => `databases.${APPWRITE_DATABASE_ID}.collections.${JOBS_COLLECTION_ID}.documents`;
