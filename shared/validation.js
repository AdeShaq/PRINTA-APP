// Validation rules shared by the browser (for instant feedback) and the
// Appwrite Functions (the actual security boundary). Keep this file free of
// dependencies and of browser/Node-only APIs so it runs in both.
//
// Functions get a copy of this file via `npm run sync:functions`; a test fails
// if the copies drift.

export const LIMITS = Object.freeze({
  NAME_MAX: 80,
  BUSINESS_NAME_MAX: 100,
  ADDRESS_MAX: 200,
  ACCOUNT_NAME_MAX: 100,
  NOTES_MAX: 500,
  MAX_FILE_BYTES: 25 * 1024 * 1024,
  MAX_FILES_PER_SUBMISSION: 10,
  MAX_COPIES: 100,
  PRICE_MAX: 100000,
  PASSWORD_MIN: 10,
});

export const RETENTION = Object.freeze({
  /** Unsaved jobs and their files are deleted this many hours after upload. */
  JOB_HOURS: 24,
  /** Jobs a printer marks "saved" are kept at most this many days. */
  SAVED_JOB_DAYS: 7,
  /** Uploaded files never attached to a job are deleted after this many hours. */
  ORPHAN_FILE_HOURS: 2,
  /** An uploaded file must be submitted within this many minutes. */
  SUBMIT_WINDOW_MINUTES: 60,
});

export const RATE_LIMITS = Object.freeze({
  /** Files one customer session may submit per hour. */
  FILES_PER_SUBMITTER_PER_HOUR: 30,
  /** Files one IP address may submit per hour (when the IP is known). */
  FILES_PER_IP_PER_HOUR: 60,
  /** Files one printer may receive per 24 hours. */
  FILES_PER_PRINTER_PER_DAY: 1000,
});

/** File types customers may upload. SVG and HTML are deliberately excluded (they can carry scripts). */
export const ALLOWED_EXTENSIONS = Object.freeze([
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'odp',
  'rtf', 'txt', 'jpg', 'jpeg', 'png', 'gif', 'webp',
]);

/** Which detected content signature each extension must have. */
const EXTENSION_KINDS = Object.freeze({
  pdf: ['pdf'],
  doc: ['ole'], xls: ['ole'], ppt: ['ole'],
  docx: ['zip'], xlsx: ['zip'], pptx: ['zip'], odt: ['zip'], ods: ['zip'], odp: ['zip'],
  rtf: ['rtf'],
  txt: ['text'],
  jpg: ['jpeg'], jpeg: ['jpeg'],
  png: ['png'],
  gif: ['gif'],
  webp: ['webp'],
});

export const MIME_BY_EXTENSION = Object.freeze({
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  odt: 'application/vnd.oasis.opendocument.text',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  odp: 'application/vnd.oasis.opendocument.presentation',
  rtf: 'application/rtf',
  txt: 'text/plain',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
});

/** Banks and wallets printers can choose from. Server-side validation only accepts these. */
export const NIGERIAN_BANKS = Object.freeze([
  'Access Bank', 'ALAT by Wema', 'Carbon', 'Citibank Nigeria', 'Ecobank Nigeria',
  'FairMoney Microfinance Bank', 'FCMB', 'Fidelity Bank', 'First Bank of Nigeria',
  'Globus Bank', 'GTBank', 'Jaiz Bank', 'Keystone Bank', 'Kuda Bank', 'Lotus Bank',
  'Moniepoint Microfinance Bank', 'OPay', 'Optimus Bank', 'PalmPay', 'Parallex Bank',
  'PiggyVest', 'Polaris Bank', 'Premium Trust Bank', 'Providus Bank', 'Signature Bank',
  'Stanbic IBTC Bank', 'Standard Chartered Bank', 'Sterling Bank', 'SunTrust Bank',
  'Taj Bank', 'Titan Trust Bank', 'UBA', 'Union Bank', 'Unity Bank', 'VFD Microfinance Bank',
  'Wema Bank', 'Zenith Bank',
]);

export const COLOR_MODES = Object.freeze(['bw', 'color']);

// --- primitives -------------------------------------------------------------

// Control characters (except tab/newline handled separately) and bidi overrides
// that could be used to disguise file names or names.
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;

/**
 * Trim, strip control characters and collapse runs of whitespace.
 * Returns '' for non-strings.
 */
export function cleanText(value, { multiline = false } = {}) {
  if (typeof value !== 'string') return '';
  let v = value.replace(CONTROL_CHARS, '');
  if (multiline) {
    v = v.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n');
  } else {
    v = v.replace(/\s+/g, ' ');
  }
  return v.trim();
}

/** Nigerian NUBAN account numbers are exactly 10 digits. */
export function isValidAccountNumber(value) {
  return typeof value === 'string' && /^\d{10}$/.test(value);
}

/**
 * Normalise a Nigerian phone number to +234XXXXXXXXXX.
 * Accepts 0803..., 803..., 234803..., +234 803 ... Returns null if invalid.
 */
export function normalizeNigerianPhone(value) {
  if (typeof value !== 'string') return null;
  const digits = value.replace(/[\s\-().]/g, '');
  let national;
  if (/^\+234\d{10}$/.test(digits)) national = digits.slice(4);
  else if (/^234\d{10}$/.test(digits)) national = digits.slice(3);
  else if (/^0\d{10}$/.test(digits)) national = digits.slice(1);
  else if (/^\d{10}$/.test(digits)) national = digits;
  else return null;
  // Nigerian mobile and fixed-line numbers start with 7, 8 or 9 (mobile) or 1-9 for landlines; reject a leading 0.
  if (national.startsWith('0')) return null;
  return `+234${national}`;
}

export function fileExtension(name) {
  if (typeof name !== 'string') return '';
  const idx = name.lastIndexOf('.');
  if (idx <= 0 || idx === name.length - 1) return '';
  return name.slice(idx + 1).toLowerCase();
}

export function isAllowedFileName(name) {
  return ALLOWED_EXTENSIONS.includes(fileExtension(name));
}

/** Make a file name safe to store and display: no paths, control chars or excessive length. */
export function sanitizeFileName(name) {
  const base = cleanText(String(name || '').split(/[\\/]/).pop() || '');
  if (base.length <= 120) return base || 'file';
  const ext = fileExtension(base);
  return ext ? `${base.slice(0, 115 - ext.length)}….${ext}` : base.slice(0, 120);
}

/**
 * Identify a file's real type from its first bytes (magic numbers).
 * @param {Uint8Array} bytes at least the first 16 bytes; 512 for text detection
 * @returns {'pdf'|'png'|'jpeg'|'gif'|'webp'|'zip'|'ole'|'rtf'|'text'|null}
 */
export function detectFileKind(bytes) {
  if (!bytes || bytes.length < 4) return null;
  const b = bytes;
  const starts = (...sig) => sig.every((v, i) => b[i] === v);
  if (starts(0x25, 0x50, 0x44, 0x46)) return 'pdf'; // %PDF
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'png';
  if (starts(0xff, 0xd8, 0xff)) return 'jpeg';
  if (starts(0x47, 0x49, 0x46, 0x38)) return 'gif'; // GIF8
  if (b.length >= 12 && starts(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp';
  if (starts(0x50, 0x4b, 0x03, 0x04)) return 'zip'; // docx/xlsx/pptx/odt…
  if (starts(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)) return 'ole'; // legacy Office
  if (starts(0x7b, 0x5c, 0x72, 0x74, 0x66)) return 'rtf'; // {\rtf
  // Plain text: no NUL bytes and mostly printable in the sample.
  const sample = b.subarray(0, Math.min(b.length, 512));
  let printable = 0;
  for (const c of sample) {
    if (c === 0) return null;
    if (c === 9 || c === 10 || c === 13 || (c >= 32 && c !== 127)) printable++;
  }
  return printable / sample.length > 0.95 ? 'text' : null;
}

export function contentMatchesExtension(name, kind) {
  const allowed = EXTENSION_KINDS[fileExtension(name)];
  return Boolean(allowed && kind && allowed.includes(kind));
}

/**
 * Validate a file chosen in the browser before upload (size, extension).
 * Returns an error message or null.
 */
export function checkFileBeforeUpload(file) {
  if (!file) return 'No file selected.';
  if (!isAllowedFileName(file.name)) {
    return `"${sanitizeFileName(file.name)}" is not a supported file type. Allowed: ${ALLOWED_EXTENSIONS.join(', ')}.`;
  }
  if (file.size <= 0) return `"${sanitizeFileName(file.name)}" is empty.`;
  if (file.size > LIMITS.MAX_FILE_BYTES) {
    return `"${sanitizeFileName(file.name)}" is larger than ${Math.round(LIMITS.MAX_FILE_BYTES / 1024 / 1024)} MB.`;
  }
  return null;
}

function toPrice(value) {
  if (value === undefined || value === null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).replace(/,/g, ''));
  if (!Number.isFinite(n) || n < 0 || n > LIMITS.PRICE_MAX) return NaN;
  return Math.round(n);
}

// --- composite validators ---------------------------------------------------

/**
 * Validate a printer profile. Unknown fields are dropped.
 * @returns {{ ok: true, value: object } | { ok: false, errors: Record<string, string> }}
 */
export function validateProfile(input) {
  const errors = {};
  const src = input && typeof input === 'object' ? input : {};

  const fullName = cleanText(src.fullName);
  if (fullName.length < 2) errors.fullName = 'Enter your business name.';
  else if (fullName.length > LIMITS.BUSINESS_NAME_MAX) errors.fullName = `Keep the business name under ${LIMITS.BUSINESS_NAME_MAX} characters.`;

  const phoneNumber = normalizeNigerianPhone(src.phoneNumber || '');
  if (!phoneNumber) errors.phoneNumber = 'Enter a valid Nigerian phone number, e.g. 0803 123 4567.';

  const businessAddress = cleanText(src.businessAddress);
  if (businessAddress.length < 5) errors.businessAddress = 'Enter your business address.';
  else if (businessAddress.length > LIMITS.ADDRESS_MAX) errors.businessAddress = `Keep the address under ${LIMITS.ADDRESS_MAX} characters.`;

  const bankName = cleanText(src.bankName);
  if (!NIGERIAN_BANKS.includes(bankName)) errors.bankName = 'Choose your bank from the list.';

  const accountNumber = String(src.accountNumber ?? '').replace(/\s/g, '');
  if (!isValidAccountNumber(accountNumber)) errors.accountNumber = 'Account numbers are 10 digits.';

  const accountName = cleanText(src.accountName);
  if (accountName.length < 2) errors.accountName = 'Enter the name on the bank account exactly as your bank shows it.';
  else if (accountName.length > LIMITS.ACCOUNT_NAME_MAX) errors.accountName = `Keep the account name under ${LIMITS.ACCOUNT_NAME_MAX} characters.`;

  const priceBw = toPrice(src.priceBw);
  if (Number.isNaN(priceBw)) errors.priceBw = `Enter a price between ₦0 and ₦${LIMITS.PRICE_MAX.toLocaleString()}.`;
  const priceColor = toPrice(src.priceColor);
  if (Number.isNaN(priceColor)) errors.priceColor = `Enter a price between ₦0 and ₦${LIMITS.PRICE_MAX.toLocaleString()}.`;

  const acceptingJobs = src.acceptingJobs === undefined ? true : src.acceptingJobs === true;

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: { fullName, phoneNumber, businessAddress, bankName, accountNumber, accountName, priceBw, priceColor, acceptingJobs },
  };
}

/**
 * Validate a customer's job submission (the metadata, not the files themselves).
 * @returns {{ ok: true, value: object } | { ok: false, errors: Record<string, string> }}
 */
export function validateSubmission(input) {
  const errors = {};
  const src = input && typeof input === 'object' ? input : {};

  const printerId = typeof src.printerId === 'string' ? src.printerId : '';
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(printerId)) errors.printerId = 'Invalid printer.';

  const customerName = cleanText(src.customerName);
  if (customerName.length < 2) errors.customerName = 'Enter your name.';
  else if (customerName.length > LIMITS.NAME_MAX) errors.customerName = `Keep your name under ${LIMITS.NAME_MAX} characters.`;

  const copies = Number(src.copies ?? 1);
  if (!Number.isInteger(copies) || copies < 1 || copies > LIMITS.MAX_COPIES) errors.copies = `Copies must be between 1 and ${LIMITS.MAX_COPIES}.`;

  const colorMode = src.colorMode ?? 'bw';
  if (!COLOR_MODES.includes(colorMode)) errors.colorMode = 'Choose black & white or colour.';

  const notes = cleanText(src.notes ?? '', { multiline: true });
  if (notes.length > LIMITS.NOTES_MAX) errors.notes = `Keep notes under ${LIMITS.NOTES_MAX} characters.`;

  const fileIds = Array.isArray(src.fileIds) ? src.fileIds : [];
  if (fileIds.length === 0) errors.fileIds = 'Select at least one file.';
  else if (fileIds.length > LIMITS.MAX_FILES_PER_SUBMISSION) errors.fileIds = `Send at most ${LIMITS.MAX_FILES_PER_SUBMISSION} files at a time.`;
  else if (!fileIds.every((id) => typeof id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(id))) errors.fileIds = 'Invalid file.';
  else if (new Set(fileIds).size !== fileIds.length) errors.fileIds = 'Duplicate file.';

  if (src.acceptedTerms !== true) errors.acceptedTerms = 'Please accept the Terms and Privacy Policy.';

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { printerId, customerName, copies, colorMode, notes, fileIds } };
}

/** Password policy for printer accounts (Appwrite also enforces its own rules). */
export function checkPassword(password, { email = '', name = '' } = {}) {
  if (typeof password !== 'string' || password.length < LIMITS.PASSWORD_MIN) {
    return `Use at least ${LIMITS.PASSWORD_MIN} characters.`;
  }
  if (password.length > 256) return 'Password is too long.';
  const lower = password.toLowerCase();
  const local = String(email).split('@')[0].toLowerCase();
  if (local.length >= 4 && lower.includes(local)) return 'Do not use your email address in your password.';
  const firstName = String(name).trim().split(/\s+/)[0]?.toLowerCase() || '';
  if (firstName.length >= 4 && lower.includes(firstName)) return 'Do not use your name in your password.';
  if (/^(.)\1+$/.test(password)) return 'Choose a less predictable password.';
  const common = ['password', '12345678', 'qwerty', 'iloveyou', 'abc12345', 'printa'];
  if (common.some((c) => lower.includes(c))) return 'Choose a less common password.';
  return null;
}

/** Unambiguous alphabet for payment references (no 0/O, 1/I/L). */
const REF_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/**
 * Build a short payment reference customers put in their transfer narration.
 * @param {Uint8Array} randomBytes at least 6 cryptographically random bytes
 */
export function makeReference(randomBytes) {
  let out = '';
  for (let i = 0; i < 6; i++) out += REF_ALPHABET[randomBytes[i] % REF_ALPHABET.length];
  return `PR-${out}`;
}
