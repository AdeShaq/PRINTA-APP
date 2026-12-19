// Types for config.js
export const DEFAULTS: Readonly<{
  APPWRITE_ENDPOINT: string;
  APPWRITE_PROJECT_ID: string;
  APPWRITE_DATABASE_ID: string;
  PRINTERS_TABLE_ID: string;
  PUBLIC_PROFILES_TABLE_ID: string;
  JOBS_TABLE_ID: string;
  RECEIPTS_TABLE_ID: string;
  ADMIN_LOGS_TABLE_ID: string;
  ADMIN_BROADCASTS_TABLE_ID: string;
  ADMIN_ACCESS_CODES_TABLE_ID: string;
  UPLOADS_BUCKET_ID: string;
  FN_CUSTOMER_API: string;
  FN_PRINTER_API: string;
  FN_ADMIN_API: string;
  FN_CLEANUP: string;
}>;
export const ADMIN_LABEL: string;
export const MASTER_LABEL: string;
export const LEGAL_VERSION: string;
