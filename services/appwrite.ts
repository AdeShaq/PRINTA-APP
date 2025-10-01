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
        const doc = await databases.getDocument(
            APPWRITE_DATABASE_ID,
            PRINTERS_COLLECTION_ID,
            uid // The document ID is now the user's UID
        );
        return {
            uid: doc.uid,
            fullName: doc.fullName,
            email: doc.email,
            phoneNumber: doc.phoneNumber,
            businessAddress: doc.businessAddress,
            bankName: doc.bankName,
            accountNumber: doc.accountNumber,
            hasSeenTour: doc.hasSeenTour,
            printerCode: doc.printerCode,
        };
    } catch (error: any) {
        // Appwrite throws an error with code 404 if the document is not found
        if (error.code === 404) {
            console.warn(`Printer profile not found for uid: ${uid}`);
            return null; // Return null if the profile doesn't exist
        }
        console.error("Error fetching printer:", error);
        throw new Error('Failed to fetch printer profile.');
    }
};

export const createPrinterProfile = async (uid: string, email: string, printerData: Omit<Printer, 'uid' | 'email' | 'hasSeenTour' | 'printerCode'>, printerCode: string): Promise<void> => {
    try {
        await databases.createDocument(
            APPWRITE_DATABASE_ID,
            PRINTERS_COLLECTION_ID,
            uid, // Use the user's auth ID as the document ID
            { ...printerData, uid, email, hasSeenTour: false, printerCode },
            [
                Permission.read(Role.user(uid)),
                Permission.update(Role.user(uid)),
                Permission.delete(Role.user(uid)),
            ]
        );
    } catch (error) {
        console.error("Failed to create printer profile:", error);
        // Attempt to delete the orphaned auth user to allow for a retry
        // This requires backend function with admin rights. For now, log and re-throw.
        throw new Error("Could not create your profile. An orphaned user may exist. Please contact support.");
    }
};

export const updatePrinter = async (uid: string, data: Partial<Omit<Printer, 'uid' | 'email'>>): Promise<void> => {
    try {
        await databases.updateDocument(
            APPWRITE_DATABASE_ID,
            PRINTERS_COLLECTION_ID,
            uid, // The document ID is the user's UID
            data
        );
    } catch (error) {
        console.error("Failed to update printer profile:", error);
        throw new Error("Could not update your profile. Please contact support.");
    }
};

export const updateUserTourStatus = async (uid: string, hasSeenTour: boolean): Promise<void> => {
    try {
        await databases.updateDocument(
            APPWRITE_DATABASE_ID,
            PRINTERS_COLLECTION_ID,
            uid, // The document ID is the user's UID
            { hasSeenTour }
        );
    } catch (error) {
        console.error("Failed to update user tour status:", error);
        throw new Error("Could not update tour status. Please contact support.");
    }
};

export const getPrinterByCode = async (printerCode: string): Promise<Printer | null> => {
    try {
        const response = await databases.listDocuments(
            APPWRITE_DATABASE_ID,
            PRINTERS_COLLECTION_ID,
            [Query.equal('printerCode', printerCode), Query.limit(1)]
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
                hasSeenTour: doc.hasSeenTour,
                printerCode: doc.printerCode,
            };
        }
        return null; // No printer found with that code
    } catch (error) {
        console.error("Error fetching printer by code:", error);
        throw new Error('Failed to look up printer code.');
    }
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

// Step 1: Upload the file and get its details
export const uploadFileToStorage = (
    file: File,
    onUploadProgress?: (progress: any) => void
) => {
    return storage.createFile(
        UPLOADS_BUCKET_ID,
        ID.unique(),
        file,
        [Permission.read(Role.any())],
        onUploadProgress
    );
};

// Step 2: Create the job document in the database after the file is uploaded
export const createJobDocument = (
    printerId: string,
    customerName: string,
    file: File,
    fileResponse: { $id: string }
) => {
    const fileId = fileResponse.$id;
    const fileUrl = storage.getFileView(UPLOADS_BUCKET_ID, fileId).toString();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    return databases.createDocument(
        APPWRITE_DATABASE_ID,
        JOBS_COLLECTION_ID,
        ID.unique(),
        {
            printerId,
            customerName,
            fileName: file.name,
            fileId: fileId,
            fileUrl: fileUrl,
            status: 'pending',
            expiresAt: expiresAt,
        }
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
        await storage.deleteFile(UPLOADS_BUCKET_ID, job.fileId);
    } catch (error) {
        console.error("Error deleting from storage (it might have already been deleted or permissions are missing):", error);
    }
    // 2. Delete the job from the database
    await databases.deleteDocument(APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID, job.id);
};

export const deleteMultipleJobs = async (jobs: PrintJob[]): Promise<void> => {
    if (jobs.length === 0) return;
    const deleteFilePromises = jobs.map(j => storage.deleteFile(UPLOADS_BUCKET_ID, j.fileId).catch(err => console.error(`Failed to delete file ${j.fileId}`, err)));
    const deleteDocPromises = jobs.map(j => databases.deleteDocument(APPWRITE_DATABASE_ID, JOBS_COLLECTION_ID, j.id));

    await Promise.allSettled([...deleteFilePromises, ...deleteDocPromises]);
};

// --- REALTIME ---
export const getJobsCollectionId = () => `databases.${APPWRITE_DATABASE_ID}.collections.${JOBS_COLLECTION_ID}.documents`;