import { Client, Account, Databases, Storage, ID, Functions, Query, Permission, Role } from 'appwrite';
import type { Printer, PrintJob } from '../types';
import { getCustomerId } from './history';

// --- INITIALIZATION ---
const APPWRITE_ENDPOINT = 'https://fra.cloud.appwrite.io/v1'; // Your Appwrite Endpoint
const APPWRITE_PROJECT_ID = '68bdcae500280a7b05b9'; // Your Appwrite Project ID
export const APPWRITE_DATABASE_ID = '68bdcbba00286717ec0c';
export const PRINTERS_COLLECTION_ID = 'printers';
export const JOBS_COLLECTION_ID = 'jobs';
export const RECEIPTS_COLLECTION_ID = 'receipts';
export const ADMIN_LOGS_COLLECTION_ID = 'admin_logs';
export const ADMIN_BROADCASTS_COLLECTION_ID = 'admin_broadcasts';
export const ADMIN_ACCESS_CODES_COLLECTION_ID = 'admin_access_codes';
export const UPLOADS_BUCKET_ID = '68bdd25b00119d90d776';
export const client = new Client();
client.setEndpoint(APPWRITE_ENDPOINT).setProject(APPWRITE_PROJECT_ID);

export const account = new Account(client);
export const databases = new Databases(client);
export const storage = new Storage(client);
const functions = new Functions(client);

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
                hasSeenTour: doc.hasSeenTour,
                printerCode: doc.printerCode,
                status: doc.status,
            };
        }
        return null;
    } catch (error) {
        console.error("Error fetching printer:", error);
        throw new Error('Failed to fetch printer profile.');
    }
};

export const createPrinterProfile = async (uid: string, email: string, printerData: Omit<Printer, 'uid' | 'email' | 'hasSeenTour' | 'printerCode'>, printerCode: string): Promise<void> => {
    try {
        await databases.createDocument(
            APPWRITE_DATABASE_ID,
            PRINTERS_COLLECTION_ID,
            ID.unique(),
            { ...printerData, uid, email, hasSeenTour: false, printerCode }
        );
    } catch (error) {
        console.error("Failed to create printer profile:", error);
        throw new Error("Could not create your profile. Please contact support.");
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
                status: doc.status,
            };
        }
        return null;
    } catch (error) {
        console.error("Error fetching printer by code:", error);
        throw new Error('Failed to look up printer code.');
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

export const updateUserTourStatus = async (uid: string, hasSeenTour: boolean): Promise<void> => {
    const printerProfile = await databases.listDocuments(
        APPWRITE_DATABASE_ID,
        PRINTERS_COLLECTION_ID,
        [Query.equal('uid', uid), Query.limit(1)]
    );

    if (printerProfile.documents.length === 0) {
        throw new Error("Printer profile not found to update tour status.");
    }

    const documentId = printerProfile.documents[0].$id;

    await databases.updateDocument(
        APPWRITE_DATABASE_ID,
        PRINTERS_COLLECTION_ID,
        documentId,
        { hasSeenTour }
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
        jobType: doc.jobType,
        jobDescription: doc.jobDescription,
        pickupTime: doc.pickupTime,
        customerContact: doc.customerContact,
        customerId: doc.customerId,
        verificationStatus: doc.verificationStatus,
        customerPhotoId: doc.customerPhotoId,
        customerPhotoUrl: doc.customerPhotoUrl,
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
    fileResponse: { $id: string },
    jobDetails: {
        jobType: 'On-Site' | 'Remote';
        jobDescription?: string;
        pickupTime?: string;
        customerContact?: string;
    }
) => {
    const fileId = fileResponse.$id;
    const fileUrl = storage.getFileView(UPLOADS_BUCKET_ID, fileId).toString();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const customerId = getCustomerId();

    const data = {
        printerId,
        customerName,
        fileName: file.name,
        fileId: fileId,
        fileUrl: fileUrl,
        status: 'pending' as const,
        expiresAt: expiresAt,
        jobType: jobDetails.jobType,
        jobDescription: jobDetails.jobDescription,
        pickupTime: jobDetails.pickupTime,
        customerContact: jobDetails.customerContact,
        customerId,
    };

    return databases.createDocument(
        APPWRITE_DATABASE_ID,
        JOBS_COLLECTION_ID,
        ID.unique(),
        data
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

export const setJobVerified = async (jobId: string): Promise<void> => {
    try {
        await databases.updateDocument(
            APPWRITE_DATABASE_ID,
            JOBS_COLLECTION_ID,
            jobId,
            { verificationStatus: 'verified' }
        );
    } catch (error: any) {
        // Fallback: If the user created enum values WITH quotes (common mistake), try sending it with quotes
        if (error.message?.includes('invalid format')) {
            await databases.updateDocument(
                APPWRITE_DATABASE_ID,
                JOBS_COLLECTION_ID,
                jobId,
                { verificationStatus: "'verified'" }
            );
        } else {
            throw error;
        }
    }
};

export const updateJobVerificationData = async (jobId: string, photoId: string, verificationCode: string): Promise<void> => {
    const photoUrl = storage.getFileView(UPLOADS_BUCKET_ID, photoId).toString();
    await databases.updateDocument(
        APPWRITE_DATABASE_ID,
        JOBS_COLLECTION_ID,
        jobId,
        {
            // Removed verificationStatus to prevent Enum mismatches
            verificationCode: verificationCode,
            customerPhotoId: photoId,
            customerPhotoUrl: photoUrl
        }
    );
};

export const executeVerification = async (payload: object) => {
    const result = await functions.createExecution(
        '68f931480004aa0a0b53', // functionId
        JSON.stringify(payload), // body
        false, // async
        '/', // path
        'POST' as any // method - cast to any to avoid Enum import issues for now
    );

    if (result.errors) {
        throw new Error(result.errors);
    }

    if (!result.responseBody) {
        throw new Error('No response from server. Please try again.');
    }

    const response = JSON.parse(result.responseBody);

    if (!response.success) {
        throw new Error(response.error || 'Verification failed.');
    }

    return response;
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

// --- PAYMENT FUNCTIONS ---

export const requestPayment = async (jobId: string, printerId: string, customerName: string, customerId: string, amount: number, printerName: string) => {
    return databases.createDocument(
        APPWRITE_DATABASE_ID,
        RECEIPTS_COLLECTION_ID,
        ID.unique(),
        {
            jobId,
            printerId,
            customerName,
            customerId,
            amount,
            status: 'requested',
            printerName,
        }
    );
};

export const uploadReceipt = async (
    receiptId: string,
    file: File,
    onUploadProgress?: (progress: any) => void
) => {
    const fileResponse = await storage.createFile(
        UPLOADS_BUCKET_ID,
        ID.unique(),
        file,
        [Permission.read(Role.any())],
        onUploadProgress
    );

    return databases.updateDocument(
        APPWRITE_DATABASE_ID,
        RECEIPTS_COLLECTION_ID,
        receiptId,
        {
            status: 'uploaded',
            fileId: fileResponse.$id,
            fileUrl: storage.getFileView(UPLOADS_BUCKET_ID, fileResponse.$id).toString(),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        }
    );
};

export const confirmPayment = async (receiptId: string) => {
    return databases.updateDocument(
        APPWRITE_DATABASE_ID,
        RECEIPTS_COLLECTION_ID,
        receiptId,
        {
            status: 'confirmed',
            confirmedAt: new Date().toISOString(),
        }
    );
};


// --- REALTIME ---
export const getJobsCollectionId = () => `databases.${APPWRITE_DATABASE_ID}.collections.${JOBS_COLLECTION_ID}.documents`;
export const getReceiptsCollectionId = () => `databases.${APPWRITE_DATABASE_ID}.collections.${RECEIPTS_COLLECTION_ID}.documents`;

export const submitAppeal = async (printerId: string, printerName: string, appealMessage: string) => {
    return databases.createDocument(
        APPWRITE_DATABASE_ID,
        ADMIN_LOGS_COLLECTION_ID,
        ID.unique(),
        {
            adminName: printerName, // Using adminName field to store printerName for visibility
            actionType: 'APPEAL',
            targetId: printerId,
            details: `Appeal Message: ${appealMessage}`,
            timestamp: new Date().toISOString()
        }
    );
};