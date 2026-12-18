// cleanup: enforces PRINTA's retention policy. Runs every hour on a schedule.
//
//  - Unsaved jobs are deleted, with their files, 24 hours after upload.
//  - Saved jobs are deleted 7 days after upload, whatever their expiresAt says
//    (the printer can edit expiresAt, so retention is computed from $createdAt).
//  - Uploaded files never attached to a job are deleted after 2 hours.
//  - Once a day, anonymous customer accounts older than 7 days are removed.
//
// Run it manually from the Appwrite console with the body {"mode":"migrate"}
// once after upgrading: it locks down rows and files created by older versions
// of the app (public files, jobs without per-row permissions).

import { Permission, Role } from 'node-appwrite';
import { services, ids, body, fail, isNotFound, allRows, deleteFileQuietly, Query } from './lib/server.js';
import { RETENTION } from './shared/validation.js';

const HOUR = 60 * 60 * 1000;
const MAX_PER_RUN = 2000;

async function deleteExpiredJobs({ tables, storage }, now, log) {
  const unsavedCutoff = new Date(now - RETENTION.JOB_HOURS * HOUR).toISOString();
  const savedCutoff = now - RETENTION.SAVED_JOB_DAYS * 24 * HOUR;
  const doomed = [];
  for await (const row of allRows(tables, ids.jobs, [
    Query.lessThan('$createdAt', unsavedCutoff),
    Query.select(['$id', '$createdAt', 'fileId', 'saved']),
    Query.orderAsc('$createdAt'),
  ], MAX_PER_RUN)) {
    if (row.saved === true && new Date(row.$createdAt).getTime() > savedCutoff) continue;
    doomed.push(row);
  }
  for (const row of doomed) {
    await deleteFileQuietly(storage, row.fileId, log);
    try {
      await tables.deleteRow({ databaseId: ids.db, tableId: ids.jobs, rowId: row.$id });
    } catch (err) {
      if (!isNotFound(err)) log(`could not delete job ${row.$id}: ${err.message}`);
    }
  }
  return doomed.length;
}

async function deleteOrphanFiles({ tables, storage }, now, log) {
  const cutoff = new Date(now - RETENTION.ORPHAN_FILE_HOURS * HOUR).toISOString();
  let deleted = 0;
  let cursor = null;
  let scanned = 0;
  while (scanned < MAX_PER_RUN) {
    const page = await storage.listFiles({
      bucketId: ids.bucket,
      queries: [Query.lessThan('$createdAt', cutoff), Query.limit(100), ...(cursor ? [Query.cursorAfter(cursor)] : [])],
    });
    if (page.files.length === 0) break;
    for (const file of page.files) {
      scanned++;
      const used = await tables.listRows({
        databaseId: ids.db, tableId: ids.jobs, queries: [Query.equal('fileId', file.$id), Query.limit(1)],
      });
      if (used.total === 0) {
        await deleteFileQuietly(storage, file.$id, log);
        deleted++;
      }
    }
    if (page.files.length < 100) break;
    cursor = page.files[page.files.length - 1].$id;
  }
  return deleted;
}

async function deleteStaleAnonymousUsers({ users }, now, log) {
  const cutoff = new Date(now - RETENTION.SAVED_JOB_DAYS * 24 * HOUR).toISOString();
  let deleted = 0;
  let cursor = null;
  let scanned = 0;
  while (scanned < MAX_PER_RUN) {
    const page = await users.list({
      queries: [Query.lessThan('$createdAt', cutoff), Query.limit(100), ...(cursor ? [Query.cursorAfter(cursor)] : [])],
    });
    if (page.users.length === 0) break;
    for (const user of page.users) {
      scanned++;
      // Anonymous sessions have no email and no phone.
      if (!user.email && !user.phone) {
        try {
          await users.delete({ userId: user.$id });
          deleted++;
        } catch (err) {
          log(`could not delete anonymous user ${user.$id}: ${err.message}`);
        }
      }
    }
    if (page.users.length < 100) break;
    cursor = page.users[page.users.length - 1].$id;
  }
  return deleted;
}

/** One-off hardening of data written by older app versions. */
async function migrate({ tables, storage }, log) {
  let jobs = 0;
  let files = 0;
  const rows = [];
  for await (const row of allRows(tables, ids.jobs, [Query.select(['$id', '$permissions', 'printerId', 'submitterId', 'fileId'])])) {
    rows.push(row);
  }
  for (const row of rows) {
    if (!row.printerId) continue;
    const printer = Role.user(row.printerId);
    const permissions = [Permission.read(printer), Permission.update(printer), Permission.delete(printer)];
    if (row.submitterId) permissions.push(Permission.read(Role.user(row.submitterId)));
    await tables.updateRow({ databaseId: ids.db, tableId: ids.jobs, rowId: row.$id, permissions });
    jobs++;
    if (row.fileId) {
      try {
        await storage.updateFile({
          bucketId: ids.bucket,
          fileId: row.fileId,
          permissions: [Permission.read(printer), Permission.delete(printer)],
        });
        files++;
      } catch (err) {
        if (!isNotFound(err)) log(`could not secure file ${row.fileId}: ${err.message}`);
      }
    }
  }
  // Legacy printer rows: make them owner-read-only (writes now go through save-profile).
  let profiles = 0;
  for await (const row of allRows(tables, ids.printers, [Query.select(['$id', 'uid'])])) {
    if (!row.uid) continue;
    await tables.updateRow({
      databaseId: ids.db, tableId: ids.printers, rowId: row.$id, permissions: [Permission.read(Role.user(row.uid))],
    });
    profiles++;
  }
  return { jobs, files, profiles };
}

export default async ({ req, res, log, error }) => {
  // Only schedules and the console may run this: user-triggered executions are refused.
  if (req.headers['x-appwrite-user-id']) return fail(res, 403, 'Forbidden.');

  let svc;
  try {
    svc = services(req);
  } catch (err) {
    error(err.message);
    return fail(res, 500, 'Not configured.');
  }
  const now = Date.now();

  try {
    if (body(req).mode === 'migrate') {
      const result = await migrate(svc, log);
      log(`migrate: ${JSON.stringify(result)}`);
      return res.json({ ok: true, migrated: result });
    }

    const expiredJobs = await deleteExpiredJobs(svc, now, log);
    const orphanFiles = await deleteOrphanFiles(svc, now, log);
    const anonymousUsers = new Date(now).getUTCHours() === 3 ? await deleteStaleAnonymousUsers(svc, now, log) : 0;
    log(`cleanup: ${expiredJobs} expired job(s), ${orphanFiles} orphan file(s), ${anonymousUsers} anonymous user(s)`);
    return res.json({ ok: true, expiredJobs, orphanFiles, anonymousUsers });
  } catch (err) {
    error(`cleanup failed: ${err.message}`);
    return fail(res, 500, 'Cleanup failed.');
  }
};
