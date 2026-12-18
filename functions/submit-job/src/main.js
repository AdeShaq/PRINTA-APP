// submit-job: the only way a print job can be created.
//
// The customer's browser uploads files to the private uploads bucket under an
// anonymous session (only that session can read them), then calls this
// function with the file IDs. The function checks everything server-side:
// who uploaded each file, its size, its real content type, the printer's
// status and rate limits. Only then does it hand the files to the printer by
// rewriting their permissions and creating the job rows.

import { createHash, randomBytes } from 'node:crypto';
import { ID, Permission, Role } from 'node-appwrite';
import {
  services, ids, callerId, body, fail, isNotFound, countRows, deleteFileQuietly, Query,
} from './lib/server.js';
import {
  validateSubmission, sanitizeFileName, isAllowedFileName, fileExtension, detectFileKind,
  contentMatchesExtension, makeReference, LIMITS, RETENTION, RATE_LIMITS,
} from './shared/validation.js';

const HOUR = 60 * 60 * 1000;

function clientIp(req) {
  const raw = req.headers['x-appwrite-client-ip'] || req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '';
  const ip = String(raw).split(',')[0].trim();
  return ip || null;
}

function hashIp(ip) {
  if (!ip) return null;
  const salt = process.env.IP_HASH_SALT;
  if (!salt) return null; // without a secret salt an IP hash is reversible; skip IP limits instead
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);
}

/** Read the first bytes of a stored file to check its real type. */
async function readFileHead(svc, fileId, bytes = 512) {
  const url = `${svc.endpoint}/storage/buckets/${encodeURIComponent(ids.bucket)}/files/${encodeURIComponent(fileId)}/download`;
  const response = await fetch(url, {
    headers: { 'X-Appwrite-Project': svc.projectId, 'X-Appwrite-Key': svc.key },
  });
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

function ownsFile(file, userId) {
  return Array.isArray(file.$permissions) && file.$permissions.some((p) => p.includes(`"user:${userId}"`));
}

export default async ({ req, res, log, error }) => {
  if (req.method !== 'POST') return fail(res, 405, 'Method not allowed.');

  const submitterId = callerId(req);
  if (!submitterId) return fail(res, 401, 'Please reload the page and try again.');

  const parsed = validateSubmission(body(req));
  if (!parsed.ok) return fail(res, 400, 'Please check the form and try again.', parsed.errors);
  const { printerId, customerName, copies, colorMode, notes, fileIds } = parsed.value;

  let svc;
  try {
    svc = services(req);
  } catch (err) {
    error(err.message);
    return fail(res, 500, 'The service is not configured correctly. Please try again later.');
  }
  const { tables, storage, users } = svc;
  const now = Date.now();

  // 1. The printer must exist, be active, have verified their email and be accepting jobs.
  let profile;
  try {
    const [user, pub] = await Promise.all([
      users.get({ userId: printerId }),
      tables.getRow({ databaseId: ids.db, tableId: ids.publicProfiles, rowId: printerId }),
    ]);
    if (!user.status) return fail(res, 403, 'This printer is not available.');
    if (!user.emailVerification) return fail(res, 403, 'This printer has not finished setting up their account yet.');
    if (pub.acceptingJobs === false) return fail(res, 403, 'This printer is not accepting new jobs right now.');
    profile = pub;
  } catch (err) {
    if (isNotFound(err)) return fail(res, 404, 'Printer not found.');
    error(`printer lookup failed: ${err.message}`);
    return fail(res, 500, 'Something went wrong. Please try again.');
  }

  // 2. Rate limits.
  const ipHash = hashIp(clientIp(req));
  try {
    const hourAgo = new Date(now - HOUR).toISOString();
    const dayAgo = new Date(now - 24 * HOUR).toISOString();
    const [bySubmitter, byPrinter, byIp] = await Promise.all([
      countRows(tables, ids.jobs, [Query.equal('submitterId', submitterId), Query.greaterThan('$createdAt', hourAgo)]),
      countRows(tables, ids.jobs, [Query.equal('printerId', printerId), Query.greaterThan('$createdAt', dayAgo)]),
      ipHash ? countRows(tables, ids.jobs, [Query.equal('ipHash', ipHash), Query.greaterThan('$createdAt', hourAgo)]) : 0,
    ]);
    if (bySubmitter + fileIds.length > RATE_LIMITS.FILES_PER_SUBMITTER_PER_HOUR
      || byIp + fileIds.length > RATE_LIMITS.FILES_PER_IP_PER_HOUR) {
      return fail(res, 429, 'You have sent a lot of files recently. Please wait a while and try again.');
    }
    if (byPrinter + fileIds.length > RATE_LIMITS.FILES_PER_PRINTER_PER_DAY) {
      return fail(res, 429, 'This printer has reached its daily limit. Please try again tomorrow.');
    }
  } catch (err) {
    error(`rate limit check failed: ${err.message}`);
    return fail(res, 500, 'Something went wrong. Please try again.');
  }

  // 3. Validate every file before touching any of them.
  const files = [];
  for (const fileId of fileIds) {
    let file;
    try {
      file = await storage.getFile({ bucketId: ids.bucket, fileId });
    } catch (err) {
      if (isNotFound(err)) return fail(res, 400, 'One of your files could not be found. Please upload it again.');
      error(`getFile failed: ${err.message}`);
      return fail(res, 500, 'Something went wrong. Please try again.');
    }
    const displayName = sanitizeFileName(file.name);
    const reject = async (message) => {
      await deleteFileQuietly(storage, fileId, log);
      return fail(res, 400, message);
    };

    // Only the session that uploaded a file may submit it. This stops anyone
    // from attaching (and so stealing) a file uploaded by someone else.
    if (!ownsFile(file, submitterId)) return fail(res, 403, 'One of your files could not be verified. Please upload it again.');
    if (now - new Date(file.$createdAt).getTime() > RETENTION.SUBMIT_WINDOW_MINUTES * 60 * 1000) {
      return reject(`"${displayName}" was uploaded too long ago. Please upload it again.`);
    }
    if (file.chunksUploaded !== file.chunksTotal) return reject(`"${displayName}" did not finish uploading. Please try again.`);
    if (!isAllowedFileName(file.name)) return reject(`"${displayName}" is not a supported file type.`);
    if (file.sizeOriginal <= 0 || file.sizeOriginal > LIMITS.MAX_FILE_BYTES) return reject(`"${displayName}" is too large.`);

    try {
      const existing = await countRows(tables, ids.jobs, [Query.equal('fileId', fileId)]);
      if (existing > 0) return fail(res, 409, `"${displayName}" has already been sent.`);
    } catch (err) {
      error(`duplicate check failed: ${err.message}`);
      return fail(res, 500, 'Something went wrong. Please try again.');
    }

    // The extension proves nothing: check the file's real content signature.
    try {
      const head = await readFileHead(svc, fileId);
      const kind = detectFileKind(head);
      if (!contentMatchesExtension(file.name, kind)) {
        log(`content mismatch for ${fileId}: ext=${fileExtension(file.name)} kind=${kind}`);
        return reject(`"${displayName}" does not look like a valid .${fileExtension(file.name)} file.`);
      }
    } catch (err) {
      error(`content check failed: ${err.message}`);
      return fail(res, 500, 'We could not check your file. Please try again.');
    }

    files.push({ file, displayName });
  }

  // 4. Hand the files to the printer and create the jobs.
  const reference = makeReference(randomBytes(6));
  const expiresAt = new Date(now + RETENTION.JOB_HOURS * HOUR).toISOString();
  const printerRole = Role.user(printerId);
  const jobIds = [];

  for (const { file, displayName } of files) {
    try {
      // Only the printer can now read or delete the file; the customer's access is removed.
      await storage.updateFile({
        bucketId: ids.bucket,
        fileId: file.$id,
        name: displayName,
        permissions: [Permission.read(printerRole), Permission.delete(printerRole)],
      });
      const row = await tables.createRow({
        databaseId: ids.db,
        tableId: ids.jobs,
        rowId: ID.unique(),
        data: {
          printerId,
          customerName,
          fileName: displayName,
          fileId: file.$id,
          // Kept for older dashboards; the file is private, so this URL alone grants nothing.
          fileUrl: `${svc.endpoint}/storage/buckets/${ids.bucket}/files/${file.$id}/view?project=${svc.projectId}`,
          fileSize: file.sizeOriginal,
          mimeType: file.mimeType,
          status: 'pending',
          paid: false,
          saved: false,
          expiresAt,
          reference,
          copies,
          colorMode,
          notes: notes || null,
          submitterId,
          ipHash,
        },
        permissions: [
          Permission.read(printerRole),
          Permission.update(printerRole),
          Permission.delete(printerRole),
          // The customer can see the status of their own job, nothing else.
          Permission.read(Role.user(submitterId)),
        ],
      });
      jobIds.push(row.$id);
    } catch (err) {
      error(`creating job for ${file.$id} failed: ${err.message}`);
      await deleteFileQuietly(storage, file.$id, log);
      if (jobIds.length === 0) return fail(res, 500, 'We could not send your files. Please try again.');
      return res.json({
        ok: true,
        partial: true,
        reference,
        jobIds,
        message: `Only ${jobIds.length} of ${files.length} files were sent. Please send the rest again.`,
      });
    }
  }

  log(`job ${reference}: ${jobIds.length} file(s) for printer ${printerId}`);
  return res.json({
    ok: true,
    reference,
    jobIds,
    printer: { name: profile.fullName },
  });
};
