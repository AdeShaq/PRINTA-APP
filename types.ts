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
  fileUrl: string;
  fileId: string;
  createdAt: string; // Appwrite returns ISO string timestamps in $createdAt
  printerId: string;
  status: 'pending' | 'completed';
}

export interface User {
  uid: string;
  email: string | null;
}