// cleanup: enforces PRINTA's retention policy. Runs hourly on a schedule.
//
//  - Jobs, their files and identity photos: deleted 24 h after upload
//    (computed from $createdAt, which nobody can edit).
//  - Receipt images: deleted 7 days after upload; receipt records after 90 days.
//  - Uploaded files never attached to a job or receipt: deleted after 2 h.
//  - Broadcasts past their expiry are switched off.
//  - Audit log entries older than a year are deleted.
//  - Once a day: anonymous customer accounts idle for 30 days are removed.
//
// Run it manually with the body {"mode":"migrate"} once after upgrading: it
// moves existing data to the new permission model (see SETUP.md).

import { createHmac } from 'node:crypto';
import { Permission, Role } from 'node-appwrite';
import { services, ids, body, fail, allRows, getRowOrNull, deleteFileQuietly, isNotFound, Query } from './lib/server.js';
import { RETENTION, ID_PATTERN } from './shared/validation.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const MAX_PER_RUN = 2000;
const iso = (ms) => new Date(ms).toISOString();

async function deleteRowQuietly(tables, tableId, rowId, log) {
  try {
    await tables.deleteRow({ databaseId: ids.db, tableId, rowId });
  } catch (err) {
    if (!isNotFound(err)) log(`could not delete ${tableId}/${rowId}: ${err.message}`);
  }
}

async function expireJobs({ tables, storage }, now, log) {
  const doomed = [];
  for await (const row of allRows(tables, ids.jobs, [
    Query.lessThan('$createdAt', iso(now - RETENTION.JOB_HOURS * HOUR)),
    Query.select(['$id', 'fileId', 'customerPhotoId']),
  ], MAX_PER_RUN)) doomed.push(row);
  for (const row of doomed) {
    await deleteFileQuietly(storage, row.fileId, log);
    await deleteFileQuietly(storage, row.customerPhotoId, log);
    await deleteRowQuietly(tables, ids.jobs, row.$id, log);
  }
  return doomed.length;
}

async function expireReceipts({ tables, storage }, now, log) {
  let files = 0;
  const withFiles = [];
  for await (const row of allRows(tables, ids.receipts, [
    Query.lessThan('$updatedAt', iso(now - RETENTION.RECEIPT_FILE_DAYS * DAY)),
    Query.isNotNull('fileId'),
    Query.select(['$id', 'fileId']),
  ], MAX_PER_RUN)) withFiles.push(row);
  for (const row of withFiles) {
    await deleteFileQuietly(storage, row.fileId, log);
    await tables.updateRow({ databaseId: ids.db, tableId: ids.receipts, rowId: row.$id, data: { fileId: null, fileUrl: null } });
    files++;
  }
  const old = [];
  for await (const row of allRows(tables, ids.receipts, [
    Query.lessThan('$createdAt', iso(now - RETENTION.RECEIPT_RECORD_DAYS * DAY)), Query.select(['$id', 'fileId']),
  ], MAX_PER_RUN)) old.push(row);
  for (const row of old) {
    await deleteFileQuietly(storage, row.fileId, log);
    await deleteRowQuietly(tables, ids.receipts, row.$id, log);
  }
  return { files, records: old.length };
}

async function isReferenced(tables, fileId) {
  const checks = await Promise.all([
    tables.listRows({ databaseId: ids.db, tableId: ids.jobs, queries: [Query.equal('fileId', fileId), Query.limit(1)] }),
    tables.listRows({ databaseId: ids.db, tableId: ids.jobs, queries: [Query.equal('customerPhotoId', fileId), Query.limit(1)] }),
    tables.listRows({ databaseId: ids.db, tableId: ids.receipts, queries: [Query.equal('fileId', fileId), Query.limit(1)] }),
  ]);
  return checks.some((c) => c.total > 0);
}

async function deleteOrphanFiles({ tables, storage }, now, log) {
  let deleted = 0;
  let cursor = null;
  let scanned = 0;
  while (scanned < MAX_PER_RUN) {
    const page = await storage.listFiles({
      bucketId: ids.bucket,
      queries: [Query.lessThan('$createdAt', iso(now - RETENTION.ORPHAN_FILE_HOURS * HOUR)), Query.limit(100), ...(cursor ? [Query.cursorAfter(cursor)] : [])],
    });
    if (page.files.length === 0) break;
    for (const file of page.files) {
      scanned++;
      if (!(await isReferenced(tables, file.$id))) {
        await deleteFileQuietly(storage, file.$id, log);
        deleted++;
      }
    }
    if (page.files.length < 100) break;
    cursor = page.files[page.files.length - 1].$id;
  }
  return deleted;
}

async function expireBroadcasts({ tables }, now) {
  const rows = [];
  for await (const row of allRows(tables, ids.broadcasts, [Query.equal('active', true), Query.lessThan('expiresAt', iso(now))], 500)) rows.push(row);
  for (const row of rows) await tables.updateRow({ databaseId: ids.db, tableId: ids.broadcasts, rowId: row.$id, data: { active: false } });
  return rows.length;
}

async function trimAuditLog({ tables }, now, log) {
  const rows = [];
  for await (const row of allRows(tables, ids.adminLogs, [Query.lessThan('$createdAt', iso(now - RETENTION.ADMIN_LOG_DAYS * DAY)), Query.select(['$id'])], MAX_PER_RUN)) rows.push(row);
  for (const row of rows) await deleteRowQuietly(tables, ids.adminLogs, row.$id, log);
  return rows.length;
}

async function deleteIdleAnonymousUsers({ users }, now, log) {
  const cutoff = now - RETENTION.ANONYMOUS_IDLE_DAYS * DAY;
  let deleted = 0;
  let cursor = null;
  let scanned = 0;
  while (scanned < MAX_PER_RUN) {
    const page = await users.list({ queries: [Query.limit(100), ...(cursor ? [Query.cursorAfter(cursor)] : [])] });
    if (page.users.length === 0) break;
    for (const user of page.users) {
      scanned++;
      const lastSeen = new Date(user.accessedAt || user.$updatedAt || user.$createdAt).getTime();
      const anonymous = !user.email && !user.phone && !(user.labels || []).includes('admin');
      if (anonymous && lastSeen < cutoff) {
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

// --- one-off migration ---------------------------------------------------------

async function migrate({ tables, storage }, log, { codes = true } = {}) {
  const result = { printers: 0, publicProfiles: 0, jobs: 0, receipts: 0, accessCodes: 0 };

  // Printers: one private row per printer with the user ID as row ID, readable
  // only by its owner, plus a public row for the upload page.
  const printerRows = [];
  for await (const row of allRows(tables, ids.printers, [])) printerRows.push(row);
  for (const row of printerRows) {
    if (!row.uid || !ID_PATTERN.test(row.uid)) continue;
    const data = {
      uid: row.uid, email: row.email, fullName: row.fullName, phoneNumber: row.phoneNumber,
      businessAddress: row.businessAddress, bankName: row.bankName, accountNumber: row.accountNumber,
      hasSeenTour: row.hasSeenTour === true, printerCode: row.printerCode || `PRNTA-${row.uid.slice(-6).toUpperCase()}`,
      status: row.status || null, accountName: row.accountName || null,
    };
    await tables.upsertRow({
      databaseId: ids.db, tableId: ids.printers, rowId: row.uid, data, permissions: [Permission.read(Role.user(row.uid))],
    });
    if (row.$id !== row.uid) await tables.deleteRow({ databaseId: ids.db, tableId: ids.printers, rowId: row.$id });
    result.printers++;
    const pub = await getRowOrNull(tables, ids.publicProfiles, row.uid);
    await tables.upsertRow({
      databaseId: ids.db, tableId: ids.publicProfiles, rowId: row.uid,
      data: {
        fullName: data.fullName, businessAddress: data.businessAddress, phoneNumber: data.phoneNumber, bankName: data.bankName,
        accountNumber: data.accountNumber, accountName: data.accountName, printerCode: data.printerCode,
        status: data.status, bankDetailsUpdatedAt: pub?.bankDetailsUpdatedAt || null,
      },
      permissions: [Permission.read(Role.any())],
    });
    result.publicProfiles++;
  }

  // Jobs and receipts: per-row permissions for the printer (and the customer,
  // when the customer is a real session rather than an old browser-made ID).
  const isUser = (id) => typeof id === 'string' && ID_PATTERN.test(id) && !id.startsWith('customer_');
  for (const [tableId, key] of [[ids.jobs, 'jobs'], [ids.receipts, 'receipts']]) {
    const rows = [];
    for await (const row of allRows(tables, tableId, [])) rows.push(row);
    for (const row of rows) {
      if (!row.printerId) continue;
      const printer = Role.user(row.printerId);
      const permissions = [Permission.read(printer), Permission.update(printer), Permission.delete(printer)];
      if (isUser(row.customerId)) permissions.push(Permission.read(Role.user(row.customerId)));
      await tables.updateRow({ databaseId: ids.db, tableId, rowId: row.$id, permissions });
      for (const fileId of [row.fileId, row.customerPhotoId].filter(Boolean)) {
        try {
          await storage.updateFile({ bucketId: ids.bucket, fileId, permissions: [Permission.read(printer), Permission.delete(printer)] });
        } catch (err) {
          if (!isNotFound(err)) log(`could not secure file ${fileId}: ${err.message}`);
        }
      }
      result[key]++;
    }
  }

  // Access codes: keep only a keyed hash of each code, never the code itself.
  // Pass {"codes": false} to leave access codes alone (old app versions compare them in clear).
  const pepper = process.env.ADMIN_CODE_PEPPER;
  if (!codes) {
    log('access codes skipped');
  } else if (pepper) {
    for await (const row of allRows(tables, ids.accessCodes, [])) {
      if (row.codeHash || !/^\d{6}$/.test(String(row.code))) continue;
      await tables.updateRow({
        databaseId: ids.db, tableId: ids.accessCodes, rowId: row.$id,
        data: { codeHash: createHmac('sha256', pepper).update(String(row.code)).digest('hex'), code: `****${String(row.code).slice(-2)}` },
        permissions: [],
      });
      result.accessCodes++;
    }
  } else {
    log('ADMIN_CODE_PEPPER missing: access codes were not migrated');
  }
  return result;
}

export default async ({ req, res, log, error }) => {
  let svc;
  try {
    svc = services(req);
  } catch (err) {
    error(err.message);
    return fail(res, 500, 'Not configured.');
  }
  // Only schedules and the Appwrite console may run this. The function grants no
  // execute permission, so app users cannot call it; refuse them anyway if they try.
  // (Console runs carry the console account's ID, which is not a project user.)
  const caller = req.headers['x-appwrite-user-id'];
  if (caller) {
    const isProjectUser = await svc.users.get({ userId: caller }).then(() => true, () => false);
    if (isProjectUser) return fail(res, 403, 'Forbidden.');
  }
  const now = Date.now();
  try {
    const input = body(req);
    if (input.mode === 'migrate') {
      const migrated = await migrate(svc, log, { codes: input.codes !== false });
      log(`migrate: ${JSON.stringify(migrated)}`);
      return res.json({ ok: true, migrated });
    }
    const summary = {
      jobs: await expireJobs(svc, now, log),
      receipts: await expireReceipts(svc, now, log),
      orphanFiles: await deleteOrphanFiles(svc, now, log),
      broadcasts: await expireBroadcasts(svc, now),
      auditLog: await trimAuditLog(svc, now, log),
      anonymousUsers: new Date(now).getUTCHours() === 3 ? await deleteIdleAnonymousUsers(svc, now, log) : 0,
    };
    log(`cleanup: ${JSON.stringify(summary)}`);
    return res.json({ ok: true, ...summary });
  } catch (err) {
    error(`cleanup failed: ${err.message}`);
    return fail(res, 500, 'Cleanup failed.');
  }
};
