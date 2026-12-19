export interface Printer {
  uid: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  businessAddress: string;
  bankName: string;
  accountNumber: string;
  hasSeenTour: boolean;
  printerCode?: string; // Optional for existing users
  status?: 'pending' | 'verified' | 'suspended';
  /** Name on the bank account, shown to customers so they can check it before paying. */
  accountName?: string;
  /** When the payment details last changed (customers are warned about recent changes). */
  bankDetailsUpdatedAt?: string | null;
}

export interface PrintJob {
  id: string; // Changed to string for Appwrite document ID ($id)
  customerName: string;
  fileName: string;
  fileUrl: string;
  fileId: string;
  createdAt: string; // Appwrite returns ISO string timestamps in $createdAt
  expiresAt: string; // ISO string for when the job and file should be auto-deleted
  printerId: string;
  status: 'pending' | 'completed';
  jobType: 'On-Site' | 'Remote';
  jobDescription?: string;
  pickupTime?: string;
  customerContact?: string;
  verificationStatus?: 'pending' | 'ready_to_scan' | 'verified' | "'pending'" | "'ready_to_scan'" | "'verified'";
  verificationCode?: string;
  customerPhotoId?: string;
  customerPhotoUrl?: string;
  customerId?: string;
  mimeType?: string;
}

export interface User {
  uid: string;
  email: string | null;
}