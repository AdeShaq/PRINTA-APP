// Browser-side access to Appwrite.
//
// Security model (see SECURITY.md):
//  - Browsers never write profiles or jobs directly. Writes go through the
//    save-profile / submit-job / delete-account Functions, which validate input
//    server-side. The only direct writes are a printer updating status/paid/saved
//    on their own jobs, and deleting them (row permissions allow nothing else).
//  - Uploaded files are private. Customers upload under an anonymous session;
//    submit-job then makes the file readable by the printer only.
//  - Printers fetch files with a short-lived JWT, never through a public URL.

import { Client, Account, Databases, Storage, Functions, ID, Query, Permission, Role, ExecutionMethod, type Models } from 'appwrite';
import { DEFAULTS } from '../shared/config.js';
import type { Printer, PublicProfile, PrintJob, ColorMode, JobStatus } from '../types';

const env = import.meta.env;
export const config = {
  endpoint: env.VITE_APPWRITE_ENDPOINT || DEFAULTS.APPWRITE_ENDPOINT,
  projectId: env.VITE_APPWRITE_PROJECT_ID || DEFAULTS.APPWRITE_PROJECT_ID,
  databaseId: env.VITE_APPWRITE_DATABASE_ID || DEFAULTS.APPWRITE_DATABASE_ID,
  printersTable: env.VITE_PRINTERS_TABLE_ID || DEFAULTS.PRINTERS_TABLE_ID,
  publicTable: env.VITE_PUBLIC_PROFILES_TABLE_ID || DEFAULTS.PUBLIC_PROFILES_TABLE_ID,
  jobsTable: env.VITE_JOBS_TABLE_ID || DEFAULTS.JOBS_TABLE_ID,
  bucketId: env.VITE_UPLOADS_BUCKET_ID || DEFAULTS.UPLOADS_BUCKET_ID,
  fn: {
    submitJob: DEFAULTS.FN_SUBMIT_JOB,
    saveProfile: DEFAULTS.FN_SAVE_PROFILE,
    deleteAccount: DEFAULTS.FN_DELETE_ACCOUNT,
  },
};

export const client = new Client().setEndpoint(config.endpoint).setProject(config.projectId);
export const account = new Account(client);
export const databases = new Databases(client);
export const storage = new Storage(client);
const functions = new Functions(client);

/** Error carrying per-field messages from a Function's validation. */
export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;
  constructor(message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

async function callFunction<T>(functionId: string, payload: unknown): Promise<T> {
  let execution: Models.Execution;
  try {
    execution = await functions.createExecution(
      functionId,
      JSON.stringify(payload),
      false,
      '/',
      ExecutionMethod.POST,
      { 'content-type': 'application/json' },
    );
  } catch (err: any) {
    if (err?.code === 429) throw new ApiError('Too many requests. Please wait a moment and try again.', 429);
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }
  let data: any = {};
  try {
    data = execution.responseBody ? JSON.parse(execution.responseBody) : {};
  } catch {
    data = {};
  }
  if (execution.status === 'failed' || execution.responseStatusCode >= 400 || data.ok === false) {
    throw new ApiError(data.error || 'Something went wrong. Please try again.', execution.responseStatusCode || 500, data.details);
  }
  return data as T;
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

// --- printer profile ---------------------------------------------------------

function toPublicProfile(doc: Models.Document): PublicProfile {
  const d = doc as any;
  return {
    uid: d.$id,
    fullName: d.fullName ?? '',
    businessAddress: d.businessAddress ?? '',
    bankName: d.bankName ?? '',
    accountNumber: d.accountNumber ?? '',
    accountName: d.accountName ?? '',
    priceBw: num(d.priceBw),
    priceColor: num(d.priceColor),
    acceptingJobs: d.acceptingJobs !== false,
    verified: d.verified === true,
    bankDetailsUpdatedAt: d.bankDetailsUpdatedAt ?? null,
  };
}

/** Public profile shown to customers. Returns null if the printer has none. */
export async function getPublicProfile(uid: string): Promise<PublicProfile | null> {
  try {
    return toPublicProfile(await databases.getDocument(config.databaseId, config.publicTable, uid));
  } catch (err: any) {
    if (err?.code === 404) return null;
    throw err;
  }
}

export interface MyProfileResult {
  profile: Printer | null;
  /** True if only a profile from an older app version exists and must be re-saved. */
  needsMigration: boolean;
}

/** The signed-in printer's own profile (private + public rows merged). */
export async function getMyProfile(uid: string): Promise<MyProfileResult> {
  let priv: any = null;
  let needsMigration = false;
  try {
    priv = await databases.getDocument(config.databaseId, config.printersTable, uid);
  } catch (err: any) {
    if (err?.code !== 404) throw err;
    // Older versions stored the profile under a random row ID.
    const legacy = await databases.listDocuments(config.databaseId, config.printersTable, [Query.equal('uid', uid), Query.limit(1)]);
    if (legacy.documents.length) {
      priv = legacy.documents[0];
      needsMigration = true;
    }
  }
  if (!priv) return { profile: null, needsMigration: false };
  const pub = await getPublicProfile(uid);
  if (!pub) needsMigration = true;
  return {
    needsMigration,
    profile: {
      uid,
      email: priv.email ?? '',
      fullName: priv.fullName ?? '',
      phoneNumber: priv.phoneNumber ?? '',
      businessAddress: priv.businessAddress ?? '',
      bankName: priv.bankName ?? '',
      accountNumber: priv.accountNumber ?? '',
      accountName: priv.accountName ?? pub?.accountName ?? '',
      priceBw: pub?.priceBw ?? null,
      priceColor: pub?.priceColor ?? null,
      acceptingJobs: pub?.acceptingJobs ?? true,
      verified: pub?.verified ?? false,
    },
  };
}

export type ProfileInput = Omit<Printer, 'uid' | 'email' | 'verified'>;

export async function saveProfile(profile: ProfileInput, acceptTerms = false): Promise<Printer> {
  const result = await callFunction<{ profile: Printer }>(config.fn.saveProfile, { action: 'save', profile, acceptTerms });
  return result.profile;
}

/** Refresh the public "verified" badge after the printer verifies their email. */
export async function syncVerification(): Promise<void> {
  await callFunction(config.fn.saveProfile, { action: 'sync' });
}

export async function deleteMyAccount(): Promise<void> {
  await callFunction(config.fn.deleteAccount, { confirm: 'DELETE' });
}

// --- jobs ----------------------------------------------------------------------

export function toPrintJob(doc: any): PrintJob {
  return {
    id: doc.$id,
    createdAt: doc.$createdAt,
    expiresAt: doc.expiresAt,
    printerId: doc.printerId,
    customerName: doc.customerName ?? '',
    fileName: doc.fileName ?? 'file',
    fileId: doc.fileId,
    fileSize: num(doc.fileSize),
    mimeType: doc.mimeType ?? null,
    status: doc.status === 'completed' ? 'completed' : 'pending',
    paid: doc.paid === true,
    saved: doc.saved === true,
    reference: doc.reference ?? null,
    copies: num(doc.copies) ?? 1,
    colorMode: doc.colorMode === 'color' ? 'color' : 'bw',
    notes: doc.notes ?? null,
  };
}

/** Every job addressed to this printer (paginated past Appwrite's 25-row default). */
export async function listJobs(printerId: string): Promise<PrintJob[]> {
  const all: PrintJob[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 50; page++) {
    const queries = [Query.equal('printerId', printerId), Query.orderDesc('$createdAt'), Query.limit(100)];
    if (cursor) queries.push(Query.cursorAfter(cursor));
    const res = await databases.listDocuments(config.databaseId, config.jobsTable, queries);
    all.push(...res.documents.map(toPrintJob));
    if (res.documents.length < 100) break;
    cursor = res.documents[res.documents.length - 1].$id;
  }
  return all;
}

export async function updateJob(jobId: string, data: Partial<{ status: JobStatus; paid: boolean; saved: boolean }>): Promise<void> {
  await databases.updateDocument(config.databaseId, config.jobsTable, jobId, data);
}

export async function updateJobs(jobIds: string[], data: Partial<{ status: JobStatus; paid: boolean }>): Promise<void> {
  const results = await Promise.allSettled(jobIds.map((id) => updateJob(id, data)));
  const failed = results.filter((r) => r.status === 'rejected').length;
  if (failed) throw new Error(`${failed} of ${jobIds.length} jobs could not be updated.`);
}

export async function deleteJob(job: PrintJob): Promise<void> {
  try {
    await storage.deleteFile(config.bucketId, job.fileId);
  } catch (err: any) {
    if (err?.code !== 404) throw err;
  }
  await databases.deleteDocument(config.databaseId, config.jobsTable, job.id);
}

export async function deleteJobs(jobs: PrintJob[]): Promise<void> {
  const results = await Promise.allSettled(jobs.map(deleteJob));
  const failed = results.filter((r) => r.status === 'rejected').length;
  if (failed) throw new Error(`${failed} of ${jobs.length} jobs could not be deleted.`);
}

export const jobsChannel = () => `databases.${config.databaseId}.collections.${config.jobsTable}.documents`;

// --- files -----------------------------------------------------------------------

let cachedJwt: { token: string; expires: number } | null = null;

async function getJwt(): Promise<string> {
  if (cachedJwt && cachedJwt.expires > Date.now()) return cachedJwt.token;
  const { jwt } = await account.createJWT();
  // Appwrite JWTs last 15 minutes; refresh well before that.
  cachedJwt = { token: jwt, expires: Date.now() + 10 * 60 * 1000 };
  return jwt;
}

export function clearFileAuthCache() {
  cachedJwt = null;
}

/**
 * Download a job's file as a Blob. Files are private, so the request is
 * authenticated with a short-lived JWT instead of a public link.
 */
export async function fetchJobFile(job: PrintJob, mimeType?: string): Promise<Blob> {
  const url = `${config.endpoint}/storage/buckets/${encodeURIComponent(config.bucketId)}/files/${encodeURIComponent(job.fileId)}/download`;
  const response = await fetch(url, {
    headers: { 'X-Appwrite-Project': config.projectId, 'X-Appwrite-JWT': await getJwt() },
  });
  if (response.status === 404) throw new Error('This file has expired or was deleted.');
  if (!response.ok) throw new Error(`Download failed (${response.status}).`);
  const blob = await response.blob();
  return mimeType ? new Blob([blob], { type: mimeType }) : blob;
}

// --- customer side -------------------------------------------------------------

/**
 * Customers do not create accounts. An anonymous Appwrite session gives each
 * browser its own identity so uploads can be private to it and rate limited.
 * Returns the session's user ID.
 */
export async function ensureCustomerSession(): Promise<string> {
  try {
    const me = await account.get();
    return me.$id;
  } catch {
    const session = await account.createAnonymousSession();
    return session.userId;
  }
}

export function uploadFile(file: File, ownerId: string, onProgress?: (fraction: number) => void) {
  return storage.createFile(
    config.bucketId,
    ID.unique(),
    file,
    // Only the uploading session can see it until submit-job hands it to the printer.
    [Permission.read(Role.user(ownerId)), Permission.delete(Role.user(ownerId))],
    (p) => onProgress?.(p.chunksTotal ? p.chunksUploaded / p.chunksTotal : p.progress / 100),
  );
}

export async function deleteUploadedFile(fileId: string) {
  try {
    await storage.deleteFile(config.bucketId, fileId);
  } catch {
    // The cleanup function removes unsubmitted uploads after 2 hours anyway.
  }
}

export interface SubmitJobInput {
  printerId: string;
  customerName: string;
  copies: number;
  colorMode: ColorMode;
  notes: string;
  fileIds: string[];
  acceptedTerms: boolean;
}

export interface SubmitJobResult {
  reference: string;
  jobIds: string[];
  partial?: boolean;
  message?: string;
}

export function submitJob(input: SubmitJobInput): Promise<SubmitJobResult> {
  return callFunction<SubmitJobResult>(config.fn.submitJob, input);
}

/** Jobs this browser sent to a printer (row permissions limit the results to them). */
export async function listMySubmissions(submitterId: string, printerId: string): Promise<PrintJob[]> {
  const res = await databases.listDocuments(config.databaseId, config.jobsTable, [
    Query.equal('submitterId', submitterId),
    Query.equal('printerId', printerId),
    Query.orderDesc('$createdAt'),
    Query.limit(25),
  ]);
  return res.documents.map(toPrintJob);
}
