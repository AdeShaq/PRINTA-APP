export interface Printer {
  uid: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  businessAddress: string;
  bankName: string;
  accountNumber: string;
}

export interface PrintJob {
  id: string; // Changed to string for Appwrite document ID ($id)
  customerName: string;
  fileName: string;
  fileType: string;
  fileUrl: string;
  fileId: string;
  createdAt: string; // Appwrite returns ISO string timestamps in $createdAt
  expiresAt: string; // ISO string for when the job and file should be auto-deleted
  printerId: string;
  status: 'pending' | 'completed';
  isSaved: boolean;
}

export interface User {
  uid: string;
  email: string | null;
}