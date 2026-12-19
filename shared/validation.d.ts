// Types for validation.js
export const LIMITS: Readonly<{
  NAME_MAX: number; BUSINESS_NAME_MAX: number; ADDRESS_MAX: number; ACCOUNT_NAME_MAX: number;
  NOTES_MAX: number; MAX_FILE_BYTES: number; MAX_FILES_PER_SUBMISSION: number; MAX_COPIES: number;
  PRICE_MAX: number; PASSWORD_MIN: number; AMOUNT_MAX: number;
}>;
export const RETENTION: Readonly<{ JOB_HOURS: number; RECEIPT_FILE_DAYS: number; RECEIPT_RECORD_DAYS: number; ADMIN_LOG_DAYS: number; ANONYMOUS_IDLE_DAYS: number; ORPHAN_FILE_HOURS: number; SUBMIT_WINDOW_MINUTES: number }>;
export const RATE_LIMITS: Readonly<{ FILES_PER_SUBMITTER_PER_HOUR: number; FILES_PER_IP_PER_HOUR: number; FILES_PER_PRINTER_PER_DAY: number }>;
export const ALLOWED_EXTENSIONS: readonly string[];
export const MIME_BY_EXTENSION: Readonly<Record<string, string>>;
export const NIGERIAN_BANKS: readonly string[];
export const ID_PATTERN: RegExp;
export const JOB_TYPES: readonly JobType[];
export const ADMIN_ROLES: readonly ('master' | 'developer' | 'support' | 'viewer')[];
export const ADMIN_PERMISSIONS: readonly string[];
export const BROADCAST_TYPES: readonly ('info' | 'warning' | 'alert')[];

export interface ProfileInput {
  fullName?: string; phoneNumber?: string; businessAddress?: string; bankName?: string;
  accountNumber?: string; accountName?: string;
}
export interface ProfileValue {
  fullName: string; phoneNumber: string; businessAddress: string; bankName: string;
  accountNumber: string; accountName: string;
}
export type JobType = 'On-Site' | 'Remote';
export interface SubmissionValue {
  printerId: string; customerName: string; jobType: JobType; jobDescription: string | null;
  pickupTime: string | null; customerContact: string | null; fileIds: string[];
}
export type Result<T> = { ok: true; value: T } | { ok: false; errors: Record<string, string> };

export function cleanText(value: unknown, opts?: { multiline?: boolean }): string;
export function isValidAccountNumber(value: unknown): boolean;
export function normalizeNigerianPhone(value: unknown): string | null;
export function fileExtension(name: string): string;
export function isAllowedFileName(name: string): boolean;
export function sanitizeFileName(name: string): string;
export function detectFileKind(bytes: Uint8Array): 'pdf' | 'png' | 'jpeg' | 'gif' | 'webp' | 'zip' | 'ole' | 'rtf' | 'text' | null;
export function contentMatchesExtension(name: string, kind: string | null): boolean;
export function checkFileBeforeUpload(file: { name: string; size: number } | null | undefined): string | null;
export function validateProfile(input: ProfileInput): Result<ProfileValue>;
export function validateSubmission(input: unknown): Result<SubmissionValue>;
export function validateAmount(value: unknown): number | null;
export function validateAccessCodeInput(input: unknown): Result<{ assigneeName: string; role: string; permissions: string[] }>;
export function validateBroadcast(input: unknown): Result<{ message: string; type: 'info' | 'warning' | 'alert' }>;
export function validateAppeal(input: unknown): string | null;
export function checkPassword(password: string, ctx?: { email?: string; name?: string }): string | null;
export function makeReference(randomBytes: Uint8Array): string;
