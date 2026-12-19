// Shared configuration used by the web app, the Appwrite Functions and the
// provisioning script. None of these values are secrets: Appwrite project,
// database, table and bucket IDs are public identifiers. Access control is
// enforced by Appwrite permissions and by the server-side Functions.
//
// The web app can override any of them with VITE_* variables (see .env.example);
// Functions can override them with environment variables of the same name
// without the VITE_ prefix.

export const DEFAULTS = Object.freeze({
  APPWRITE_ENDPOINT: 'https://fra.cloud.appwrite.io/v1',
  APPWRITE_PROJECT_ID: '68bdcae500280a7b05b9',
  APPWRITE_DATABASE_ID: '68bdcbba00286717ec0c',
  PRINTERS_TABLE_ID: 'printers',
  PUBLIC_PROFILES_TABLE_ID: 'printer_public',
  JOBS_TABLE_ID: 'jobs',
  RECEIPTS_TABLE_ID: 'receipts',
  ADMIN_LOGS_TABLE_ID: 'admin_logs',
  ADMIN_BROADCASTS_TABLE_ID: 'admin_broadcasts',
  ADMIN_ACCESS_CODES_TABLE_ID: 'admin_access_codes',
  UPLOADS_BUCKET_ID: '68bdd25b00119d90d776',
  /** One function serves customer, printer and admin requests ({ scope, action }). */
  FN_API: 'api',
  FN_CLEANUP: 'cleanup',
});

/** Appwrite user labels that mark admin accounts (checked server-side by the api function). */
export const ADMIN_LABEL = 'admin';
export const MASTER_LABEL = 'master';

/** Version of the Terms of Service / Privacy Policy users accept. */
export const LEGAL_VERSION = '2026-12-18';
