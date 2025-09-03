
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
  id: string;
  customerName: string;
  fileName: string;
  fileUrl: string; // This would be a gs:// URL in a real app
  createdAt: number; // Using timestamp for easier serialization
  printerId: string;
}

export interface User {
  uid: string;
  email: string | null;
}
