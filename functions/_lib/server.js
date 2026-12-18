// Helpers shared by every PRINTA Appwrite Function.
// Copied into each function's src/lib/ by `npm run sync:functions`.

import { Client, TablesDB, Storage, Users, Query, AppwriteException } from 'node-appwrite';
import { DEFAULTS } from '../shared/config.js';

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
  get bucket() { return cfg('UPLOADS_BUCKET_ID'); },
};

/** The ID of the user who triggered the execution, or null for schedules/console. */
export function callerId(req) {
  const id = req.headers['x-appwrite-user-id'];
  return typeof id === 'string' && id.length > 0 ? id : null;
}

/** Parse the JSON body, tolerating runtimes that already parsed it. */
export function body(req) {
  if (req.bodyJson && typeof req.bodyJson === 'object') return req.bodyJson;
  if (typeof req.body === 'object' && req.body !== null) return req.body;
  try {
    return req.body ? JSON.parse(req.body) : {};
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

export { Query };
