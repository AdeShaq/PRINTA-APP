/** A printer's own profile (private row, readable only by them). */
export interface Printer {
  uid: string;
  email: string;
  fullName: string;
  phoneNumber: string;
  businessAddress: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  priceBw: number | null;
  priceColor: number | null;
  acceptingJobs: boolean;
  verified: boolean;
}

/** What customers see on the upload page (public row). */
export interface PublicProfile {
  uid: string;
  fullName: string;
  businessAddress: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  priceBw: number | null;
  priceColor: number | null;
  acceptingJobs: boolean;
  verified: boolean;
  bankDetailsUpdatedAt: string | null;
}

export type JobStatus = 'pending' | 'completed';
export type ColorMode = 'bw' | 'color';

export interface PrintJob {
  id: string;
  createdAt: string;
  expiresAt: string;
  printerId: string;
  customerName: string;
  fileName: string;
  fileId: string;
  fileSize: number | null;
  mimeType: string | null;
  status: JobStatus;
  paid: boolean;
  saved: boolean;
  reference: string | null;
  copies: number;
  colorMode: ColorMode;
  notes: string | null;
}

export interface User {
  uid: string;
  email: string;
  name: string;
  emailVerified: boolean;
}
