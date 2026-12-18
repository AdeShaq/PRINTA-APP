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
  UPLOADS_BUCKET_ID: '68bdd25b00119d90d776',
  FN_SUBMIT_JOB: 'submit-job',
  FN_SAVE_PROFILE: 'save-profile',
  FN_DELETE_ACCOUNT: 'delete-account',
  FN_CLEANUP: 'cleanup',
});

/** Version of the Terms of Service / Privacy Policy users accept at sign-up. */
export const LEGAL_VERSION = '2026-12-18';
