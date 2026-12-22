// customer scope: everything a customer's browser may change, checked server-side.
//
// Customers do not create accounts: the browser holds an anonymous Appwrite
// session, so every upload belongs to that session and only it can use it.
//
// Actions (POST body { action, ... }):
//   submitJob           create print jobs from files the caller uploaded
//   submitVerification  attach an identity photo to the caller's remote jobs, get a pickup code
//   uploadReceipt       attach a payment receipt to a payment request addressed to the caller

import { randomInt } from 'node:crypto';
import { ID, Permission, Role } from 'node-appwrite';
import {
  services, ids, callerId, fail, countRows, getRowOrNull, callerIpHash, verifyUpload, dispatch, Query,
} from './lib/server.js';
import { validateSubmission, RETENTION, RATE_LIMITS, ID_PATTERN } from './shared/validation.js';

const HOUR = 60 * 60 * 1000;
const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function pickupCode() {
  let out = '';
  for (let i = 0; i < 6; i++) out += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return out;
}

const viewUrl = (svc, fileId) => `${svc.endpoint}/storage/buckets/${ids.bucket}/files/${fileId}/view?project=${svc.projectId}`;

async function submitJob({ req, res, log, input, svc, uid }) {
  if (input.acceptedTerms !== true) {
    return fail(res, 400, 'Please accept the Terms and Privacy Policy.', { acceptedTerms: 'Required' });
  }
  const parsed = validateSubmission(input);
  if (!parsed.ok) return fail(res, 400, Object.values(parsed.errors)[0], parsed.errors);
  const { printerId, customerName, jobType, jobDescription, pickupTime, customerContact, fileIds } = parsed.value;
  const { tables, storage } = svc;
  const now = Date.now();

  const printer = await getRowOrNull(tables, ids.publicProfiles, printerId);
  if (!printer) return fail(res, 404, 'Printer not found.');
  if (printer.status === 'suspended') return fail(res, 403, 'This printer is not accepting jobs right now.');

  const ipHash = callerIpHash(req);
  const hourAgo = new Date(now - HOUR).toISOString();
  const dayAgo = new Date(now - 24 * HOUR).toISOString();
  const [bySubmitter, byPrinter, byIp] = await Promise.all([
    countRows(tables, ids.jobs, [Query.equal('customerId', uid), Query.greaterThan('$createdAt', hourAgo)]),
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

  // Validate every file before handing any of them over.
  const checked = [];
  for (const fileId of fileIds) {
    if ((await countRows(tables, ids.jobs, [Query.equal('fileId', fileId)])) > 0) {
      return fail(res, 409, 'This file has already been sent.');
    }
    checked.push(await verifyUpload(svc, fileId, uid, { log }));
  }

  const printerRole = Role.user(printerId);
  const expiresAt = new Date(now + RETENTION.JOB_HOURS * HOUR).toISOString();
  const jobIds = [];
  for (const { file, name } of checked) {
    // Only the printer can now read or delete the file; the customer's own access is removed.
    await storage.updateFile({
      bucketId: ids.bucket, fileId: file.$id, name,
      permissions: [Permission.read(printerRole), Permission.delete(printerRole)],
    });
    const row = await tables.createRow({
      databaseId: ids.db,
      tableId: ids.jobs,
      rowId: ID.unique(),
      data: {
        printerId,
        customerName,
        fileName: name,
        fileId: file.$id,
        // Kept for compatibility; the file is private, so this URL alone grants nothing.
        fileUrl: viewUrl(svc, file.$id),
        fileSize: file.sizeOriginal,
        mimeType: file.mimeType,
        status: 'pending',
        expiresAt,
        jobType,
        jobDescription,
        pickupTime,
        customerContact,
        customerId: uid,
        ipHash,
      },
      permissions: [
        Permission.read(printerRole), Permission.update(printerRole), Permission.delete(printerRole),
        // The customer can follow their own job, nothing else.
        Permission.read(Role.user(uid)),
      ],
    });
    jobIds.push(row.$id);
  }
  log(`${jobIds.length} job(s) for printer ${printerId}`);
  return res.json({ ok: true, jobIds });
}

async function submitVerification({ res, log, input, svc, uid }) {
  const jobIds = Array.isArray(input.jobIds) ? [...new Set(input.jobIds)] : [];
  if (jobIds.length === 0 || jobIds.length > 20 || !jobIds.every((id) => typeof id === 'string' && ID_PATTERN.test(id))) {
    return fail(res, 400, 'Invalid jobs.');
  }
  if (typeof input.photoId !== 'string' || !ID_PATTERN.test(input.photoId)) return fail(res, 400, 'Invalid photo.');
  const { tables, storage } = svc;

  const jobs = [];
  for (const jobId of jobIds) {
    const job = await getRowOrNull(tables, ids.jobs, jobId);
    if (!job || job.customerId !== uid) return fail(res, 403, 'These jobs do not belong to you.');
    jobs.push(job);
  }
  const printerIds = new Set(jobs.map((j) => j.printerId));
  if (printerIds.size !== 1) return fail(res, 400, 'All jobs must be for the same printer.');
  const printerRole = Role.user([...printerIds][0]);

  const { file } = await verifyUpload(svc, input.photoId, uid, { kinds: ['jpeg', 'png', 'webp'], log });
  await storage.updateFile({
    bucketId: ids.bucket, fileId: file.$id, name: `verification-${jobIds[0]}.jpg`,
    // The printer sees the photo to match the person at pickup; the customer keeps a view of their own pass.
    permissions: [Permission.read(printerRole), Permission.delete(printerRole), Permission.read(Role.user(uid))],
  });

  const code = pickupCode();
  for (const job of jobs) {
    // Replace any earlier photo for this job.
    if (job.customerPhotoId && job.customerPhotoId !== file.$id) {
      await storage.deleteFile({ bucketId: ids.bucket, fileId: job.customerPhotoId }).catch(() => {});
    }
    await tables.updateRow({
      databaseId: ids.db, tableId: ids.jobs, rowId: job.$id,
      data: { verificationCode: code, customerPhotoId: file.$id, customerPhotoUrl: viewUrl(svc, file.$id) },
    });
  }
  return res.json({ ok: true, code, photoId: file.$id });
}

async function uploadReceipt({ res, log, input, svc, uid }) {
  if (typeof input.receiptId !== 'string' || !ID_PATTERN.test(input.receiptId)) return fail(res, 400, 'Invalid payment request.');
  if (typeof input.fileId !== 'string' || !ID_PATTERN.test(input.fileId)) return fail(res, 400, 'Invalid file.');
  const { tables, storage } = svc;

  const receipt = await getRowOrNull(tables, ids.receipts, input.receiptId);
  if (!receipt || receipt.customerId !== uid) return fail(res, 404, 'Payment request not found.');
  if (receipt.status === 'confirmed') return fail(res, 409, 'This payment has already been confirmed.');

  const { file } = await verifyUpload(svc, input.fileId, uid, { kinds: ['jpeg', 'png', 'webp', 'pdf'], log });
  const printerRole = Role.user(receipt.printerId);
  await storage.updateFile({
    bucketId: ids.bucket, fileId: file.$id, name: `receipt-${receipt.$id}.${file.name.split('.').pop()}`,
    permissions: [Permission.read(printerRole), Permission.delete(printerRole), Permission.read(Role.user(uid))],
  });
  if (receipt.fileId && receipt.fileId !== file.$id) {
    await storage.deleteFile({ bucketId: ids.bucket, fileId: receipt.fileId }).catch(() => {});
  }
  const row = await tables.updateRow({
    databaseId: ids.db, tableId: ids.receipts, rowId: receipt.$id,
    data: {
      status: 'uploaded',
      fileId: file.$id,
      fileUrl: viewUrl(svc, file.$id),
      expiresAt: new Date(Date.now() + RETENTION.RECEIPT_FILE_DAYS * 24 * HOUR).toISOString(),
    },
  });
  return res.json({ ok: true, receipt: { $id: row.$id, status: row.status } });
}

export default async (ctx) => {
  const uid = callerId(ctx.req);
  if (!uid) return fail(ctx.res, 401, 'Please reload the page and try again.');
  let svc;
  try {
    svc = services(ctx.req);
  } catch (err) {
    ctx.error(err.message);
    return fail(ctx.res, 500, 'The service is not configured correctly. Please try again later.');
  }
  return dispatch({ ...ctx, svc, uid }, { submitJob, submitVerification, uploadReceipt });
};
