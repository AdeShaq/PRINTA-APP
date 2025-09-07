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
  id: number; // Changed to number for Supabase primary key
  customerName: string;
  fileName: string;
  fileUrl: string;
  createdAt: string; // Supabase returns ISO string timestamps
  printerId: string;
  storagePath: string;
  status: 'pending' | 'completed';
}

export interface User {
  uid: string;
  email: string | null;
}
