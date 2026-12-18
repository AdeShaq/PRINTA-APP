// delete-account: erase a printer's account and every piece of data tied to it
// (right to erasure, NDPA 2023 s.34 / GDPR art. 17).
//
// Deletes, in order: every job row and uploaded file addressed to the printer,
// the private and public profile rows (including legacy rows), then the
// Appwrite user itself, which also ends all of their sessions.

import { services, ids, callerId, body, fail, isNotFound, allRows, deleteFileQuietly, Query } from './lib/server.js';

export default async ({ req, res, log, error }) => {
  if (req.method !== 'POST') return fail(res, 405, 'Method not allowed.');
  const uid = callerId(req);
  if (!uid) return fail(res, 401, 'Please sign in again.');
  if (body(req).confirm !== 'DELETE') return fail(res, 400, 'Type DELETE to confirm.');

  let svc;
  try {
    svc = services(req);
  } catch (err) {
    error(err.message);
    return fail(res, 500, 'The service is not configured correctly.');
  }
  const { tables, storage, users } = svc;

  try {
    const user = await users.get({ userId: uid });
    if (!user.email) return fail(res, 403, 'Only printer accounts can be deleted here.');

    let jobs = 0;
    // Collect first, then delete, so pagination is not disturbed by deletions.
    const jobRows = [];
    for await (const row of allRows(tables, ids.jobs, [Query.equal('printerId', uid), Query.select(['$id', 'fileId'])])) {
      jobRows.push(row);
    }
    for (const row of jobRows) {
      await deleteFileQuietly(storage, row.fileId, log);
      await tables.deleteRow({ databaseId: ids.db, tableId: ids.jobs, rowId: row.$id });
      jobs++;
    }

    const profileRows = [];
    for await (const row of allRows(tables, ids.printers, [Query.equal('uid', uid), Query.select(['$id'])])) {
      profileRows.push(row.$id);
    }
    if (!profileRows.includes(uid)) profileRows.push(uid);
    for (const rowId of profileRows) {
      try {
        await tables.deleteRow({ databaseId: ids.db, tableId: ids.printers, rowId });
      } catch (err) {
        if (!isNotFound(err)) throw err;
      }
    }
    try {
      await tables.deleteRow({ databaseId: ids.db, tableId: ids.publicProfiles, rowId: uid });
    } catch (err) {
      if (!isNotFound(err)) throw err;
    }

    await users.delete({ userId: uid });
    log(`account ${uid} deleted with ${jobs} job(s)`);
    return res.json({ ok: true, deletedJobs: jobs });
  } catch (err) {
    error(`delete-account failed for ${uid}: ${err.message}`);
    return fail(res, 500, 'We could not delete your account. Please try again or contact support.');
  }
};
