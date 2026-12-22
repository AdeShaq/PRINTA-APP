// Helpers shared by every PRINTA Appwrite Function.
// Copied into each function's src/lib/ by `npm run sync:functions`.

import { createHash } from 'node:crypto';
import { Client, TablesDB, Storage, Users, Query, AppwriteException } from 'node-appwrite';
import { DEFAULTS } from '../shared/config.js';
import {
  LIMITS, RETENTION, sanitizeFileName, isAllowedFileName, detectFileKind, contentMatchesExtension, fileExtension,
} from '../shared/validation.js';

/** Resolve an ID from the environment, falling back to the shared default. */
export function cfg(key) {
  return process.env[key] || DEFAULTS[key];
}

/**
 * Build server SDK clients from the execution's dynamic API key.
 * Appwrite injects a short-lived key scoped to the function's configured scopes
 * in the `x-appwrite-key` header; no long-lived secret has to be stored.
 */
export function services(req) {
  const endpoint = process.env.APPWRITE_FUNCTION_API_ENDPOINT || cfg('APPWRITE_ENDPOINT');
  const projectId = process.env.APPWRITE_FUNCTION_PROJECT_ID || cfg('APPWRITE_PROJECT_ID');
  const key = req.headers['x-appwrite-key'] || process.env.APPWRITE_API_KEY;
  if (!key) throw new Error('Missing API key: the function has no x-appwrite-key header.');
  const client = new Client().setEndpoint(endpoint).setProject(projectId).setKey(key);
  return {
    client,
    endpoint,
    projectId,
    key,
    tables: new TablesDB(client),
    storage: new Storage(client),
    users: new Users(client),
  };
}

export const ids = {
  get db() { return cfg('APPWRITE_DATABASE_ID'); },
  get printers() { return cfg('PRINTERS_TABLE_ID'); },
  get publicProfiles() { return cfg('PUBLIC_PROFILES_TABLE_ID'); },
  get jobs() { return cfg('JOBS_TABLE_ID'); },
  get receipts() { return cfg('RECEIPTS_TABLE_ID'); },
  get adminLogs() { return cfg('ADMIN_LOGS_TABLE_ID'); },
  get broadcasts() { return cfg('ADMIN_BROADCASTS_TABLE_ID'); },
  get accessCodes() { return cfg('ADMIN_ACCESS_CODES_TABLE_ID'); },
  get bucket() { return cfg('UPLOADS_BUCKET_ID'); },
};

/** The ID of the user who triggered the execution, or null for schedules/console. */
export function callerId(req) {
  const id = req.headers['x-appwrite-user-id'];
  return typeof id === 'string' && id.length > 0 ? id : null;
}

/** Parse the JSON body, tolerating runtimes that already parsed it. */
export function body(req) {
  // Never touch req.bodyJson: in the Appwrite runtime it is a getter that throws
  // on an empty body (scheduled runs send none).
  const raw = req.bodyText ?? req.body;
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw !== 'string' || raw.trim() === '') return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/** Send a generic error. Internal details are logged, never returned. */
export function fail(res, status, message, details) {
  const payload = { ok: false, error: message };
  if (details) payload.details = details;
  return res.json(payload, status);
}

export function isNotFound(err) {
  return err instanceof AppwriteException ? err.code === 404 : err?.code === 404;
}

/** Iterate every row matching `queries`, 100 at a time, using cursor pagination. */
export async function* allRows(tables, tableId, queries = [], max = Infinity) {
  let cursor = null;
  let seen = 0;
  while (seen < max) {
    const page = await tables.listRows({
      databaseId: ids.db,
      tableId,
      queries: [...queries, Query.limit(100), ...(cursor ? [Query.cursorAfter(cursor)] : [])],
    });
    for (const row of page.rows) {
      yield row;
      seen++;
      if (seen >= max) return;
    }
    if (page.rows.length < 100) return;
    cursor = page.rows[page.rows.length - 1].$id;
  }
}

/** Count rows matching `queries` (uses the list total, fetching a single row). */
export async function countRows(tables, tableId, queries) {
  const page = await tables.listRows({ databaseId: ids.db, tableId, queries: [...queries, Query.limit(1)] });
  return page.total;
}

/** Delete a storage file, ignoring "already gone". */
export async function deleteFileQuietly(storage, fileId, log) {
  if (!fileId) return;
  try {
    await storage.deleteFile({ bucketId: ids.bucket, fileId });
  } catch (err) {
    if (!isNotFound(err)) log?.(`Could not delete file ${fileId}: ${err.message}`);
  }
}

/** Fetch a row, returning null instead of throwing when it does not exist. */
export async function getRowOrNull(tables, tableId, rowId) {
  try {
    return await tables.getRow({ databaseId: ids.db, tableId, rowId });
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

/** Salted hash of the caller's IP (null when no salt or IP is available). */
export function callerIpHash(req) {
  const raw = req.headers['x-appwrite-client-ip'] || req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '';
  const ip = String(raw).split(',')[0].trim();
  const salt = process.env.IP_HASH_SALT;
  if (!ip || !salt) return null;
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);
}

/** Read the first bytes of a stored file to check its real type. */
export async function readFileHead(svc, fileId, bytes = 512) {
  const url = `${svc.endpoint}/storage/buckets/${encodeURIComponent(ids.bucket)}/files/${encodeURIComponent(fileId)}/download`;
  const response = await fetch(url, { headers: { 'X-Appwrite-Project': svc.projectId, 'X-Appwrite-Key': svc.key } });
  if (!response.ok || !response.body) throw new Error(`download failed with ${response.status}`);
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (total < bytes) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
  const out = new Uint8Array(Math.min(total, bytes));
  let offset = 0;
  for (const c of chunks) {
    const take = Math.min(c.length, out.length - offset);
    out.set(c.subarray(0, take), offset);
    offset += take;
    if (offset >= out.length) break;
  }
  return out;
}

export function ownsFile(file, userId) {
  return Array.isArray(file.$permissions) && file.$permissions.some((p) => p.includes(`"user:${userId}"`));
}

export class UploadError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/**
 * Check a file a user just uploaded before the server hands it to someone else.
 * Throws UploadError (and deletes the file when it is unusable).
 * @param {object} opts
 * @param {string[]} [opts.kinds] restrict to these detected kinds (e.g. ['jpeg','png'] for photos)
 */
export async function verifyUpload(svc, fileId, ownerId, { kinds, log } = {}) {
  let file;
  try {
    file = await svc.storage.getFile({ bucketId: ids.bucket, fileId });
  } catch (err) {
    if (isNotFound(err)) throw new UploadError('Your file could not be found. Please upload it again.');
    throw err;
  }
  const name = sanitizeFileName(file.name);
  const reject = async (message) => {
    await deleteFileQuietly(svc.storage, fileId, log);
    throw new UploadError(message);
  };
  // Only the session that uploaded a file may use it, so nobody can attach (and steal) another person's upload.
  if (!ownsFile(file, ownerId)) throw new UploadError('Your file could not be verified. Please upload it again.', 403);
  if (Date.now() - new Date(file.$createdAt).getTime() > RETENTION.SUBMIT_WINDOW_MINUTES * 60 * 1000) {
    await reject(`"${name}" was uploaded too long ago. Please upload it again.`);
  }
  if (file.chunksUploaded !== file.chunksTotal) await reject(`"${name}" did not finish uploading. Please try again.`);
  if (!isAllowedFileName(file.name)) await reject(`"${name}" is not a supported file type.`);
  if (file.sizeOriginal <= 0 || file.sizeOriginal > LIMITS.MAX_FILE_BYTES) await reject(`"${name}" is too large.`);
  // The extension proves nothing: check the file's real content signature.
  const kind = detectFileKind(await readFileHead(svc, fileId));
  if (!contentMatchesExtension(file.name, kind) || (kinds && !kinds.includes(kind))) {
    log?.(`content mismatch for ${fileId}: ext=${fileExtension(file.name)} kind=${kind}`);
    await reject(`"${name}" does not look like a valid .${fileExtension(file.name)} file.`);
  }
  return { file, name };
}

/** Write an audit-log entry. Never throws: logging must not break the action. */
export async function audit(tables, { actor, action, target, details }, log) {
  try {
    const { ID } = await import('node-appwrite');
    await tables.createRow({
      databaseId: ids.db,
      tableId: ids.adminLogs,
      rowId: ID.unique(),
      data: {
        adminName: String(actor).slice(0, 100),
        actionType: String(action).slice(0, 50),
        targetId: String(target).slice(0, 100),
        details: String(details).slice(0, 1000),
      },
      permissions: [],
    });
  } catch (err) {
    log?.(`audit log failed: ${err.message}`);
  }
}

/** Route a request body's `action` to a handler map. */
export async function dispatch(ctx, handlers) {
  const { req, res, error } = ctx;
  if (req.method !== 'POST') return fail(res, 405, 'Method not allowed.');
  const input = body(req);
  const handler = Object.prototype.hasOwnProperty.call(handlers, input.action) ? handlers[input.action] : null;
  if (!handler) return fail(res, 400, 'Unknown action.');
  try {
    return await handler({ ...ctx, input });
  } catch (err) {
    if (err instanceof UploadError) return fail(res, err.status, err.message);
    error(`${input.action} failed: ${err?.message}`);
    return fail(res, 500, 'Something went wrong. Please try again.');
  }
}

export { Query };
