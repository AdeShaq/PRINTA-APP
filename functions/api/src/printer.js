// printer scope: everything a signed-in printer may change that needs server checks.
//
// Printer profiles are written only here (browsers cannot write them directly),
// so every field is validated and fields only admins control (status) or the
// server controls (printerCode, email) cannot be tampered with.
//
// Two rows per printer, both with the printer's user ID as row ID:
//   printers/{uid}        private: email, phone, terms acceptance (owner can read)
//   printer_public/{uid}  public: what customers see on the upload page (anyone can read):
//                         business name, address, phone, bank, account number/name, code, status
//
// Actions (POST body { action, ... }):
//   saveProfile     create or update the profile           { profile, acceptTerms? }
//   setTourSeen     remember the dashboard tour was seen   { hasSeenTour }
//   appeal          appeal a suspension                    { message }
//   requestPayment  ask a customer to pay for a job        { jobId, amount }
//   confirmPayment  confirm a receipt                      { receiptId }
//   deleteAccount   erase the account and all its data     { confirm: 'DELETE' }

import { ID, Permission, Role } from 'node-appwrite';
import {
  services, ids, callerId, fail, allRows, countRows, getRowOrNull, deleteFileQuietly, audit, dispatch, isNotFound, Query,
} from './lib/server.js';
import { validateProfile, validateAmount, validateAppeal, ID_PATTERN } from './shared/validation.js';
import { LEGAL_VERSION } from './shared/config.js';

const DAY = 24 * 60 * 60 * 1000;

function codeFor(uid) {
  return `PRNTA-${uid.slice(-6).toUpperCase()}`;
}

/** The caller's private profile row, migrating a legacy random-ID row if needed. */
async function loadProfile(tables, uid) {
  const own = await getRowOrNull(tables, ids.printers, uid);
  const legacy = [];
  for await (const row of allRows(tables, ids.printers, [Query.equal('uid', uid)], 20)) {
    if (row.$id !== uid) legacy.push(row);
  }
  return { row: own || legacy[0] || null, legacy };
}

async function writePublic(tables, uid, data) {
  return tables.upsertRow({
    databaseId: ids.db, tableId: ids.publicProfiles, rowId: uid, data,
    permissions: [Permission.read(Role.any())],
  });
}

function toProfile(row, pub) {
  return {
    uid: row.uid,
    fullName: row.fullName,
    email: row.email,
    phoneNumber: row.phoneNumber,
    businessAddress: row.businessAddress,
    bankName: row.bankName,
    accountNumber: row.accountNumber,
    accountName: row.accountName || pub?.accountName || '',
    hasSeenTour: row.hasSeenTour === true,
    printerCode: row.printerCode,
    status: row.status || 'pending',
  };
}

async function saveProfile({ res, log, input, svc, uid, user }) {
  const parsed = validateProfile(input.profile);
  if (!parsed.ok) return fail(res, 400, Object.values(parsed.errors)[0], parsed.errors);
  const p = parsed.value;
  const { tables } = svc;

  const { row: existing, legacy } = await loadProfile(tables, uid);
  if (!existing && input.acceptTerms !== true) {
    return fail(res, 400, 'Please accept the Terms of Service and Privacy Policy.', { acceptTerms: 'Required' });
  }
  const pub = await getRowOrNull(tables, ids.publicProfiles, uid);
  const nowIso = new Date().toISOString();
  const status = existing?.status || null; // only admins change this
  const printerCode = existing?.printerCode || codeFor(uid);
  const bankChanged = Boolean(existing)
    && (existing.accountNumber !== p.accountNumber || existing.bankName !== p.bankName);

  const row = await tables.upsertRow({
    databaseId: ids.db,
    tableId: ids.printers,
    rowId: uid,
    data: {
      uid,
      email: user.email,
      fullName: p.fullName,
      phoneNumber: p.phoneNumber,
      businessAddress: p.businessAddress,
      bankName: p.bankName,
      accountNumber: p.accountNumber,
      accountName: p.accountName || null,
      hasSeenTour: existing?.hasSeenTour === true,
      printerCode,
      status,
      termsAcceptedAt: existing?.termsAcceptedAt || nowIso,
      termsVersion: existing?.termsVersion || LEGAL_VERSION,
    },
    permissions: [Permission.read(Role.user(uid))],
  });
  const newPub = await writePublic(tables, uid, {
    fullName: p.fullName,
    // Business phone: customers with remote jobs call the shop from the upload page.
    phoneNumber: p.phoneNumber,
    businessAddress: p.businessAddress,
    bankName: p.bankName,
    accountNumber: p.accountNumber,
    accountName: p.accountName || null,
    printerCode,
    status,
    // Customers are warned when payment details changed recently (account-takeover signal).
    bankDetailsUpdatedAt: bankChanged ? nowIso : (pub?.bankDetailsUpdatedAt || null),
  });
  for (const old of legacy) {
    await tables.deleteRow({ databaseId: ids.db, tableId: ids.printers, rowId: old.$id });
  }
  if (bankChanged) log(`bank details changed for ${uid}`);
  return res.json({ ok: true, profile: toProfile(row, newPub) });
}

async function setTourSeen({ res, input, svc, uid }) {
  const { row } = await loadProfile(svc.tables, uid);
  if (!row) return fail(res, 404, 'Profile not found.');
  await svc.tables.updateRow({
    databaseId: ids.db, tableId: ids.printers, rowId: row.$id, data: { hasSeenTour: input.hasSeenTour !== false },
  });
  return res.json({ ok: true });
}

async function appeal({ res, log, input, svc, uid }) {
  const message = validateAppeal(input.message);
  if (!message) return fail(res, 400, 'Please write between 10 and 900 characters.');
  const { row } = await loadProfile(svc.tables, uid);
  if (!row) return fail(res, 404, 'Profile not found.');
  if (row.status !== 'suspended') return fail(res, 400, 'Your account is not suspended.');
  const recent = await countRows(svc.tables, ids.adminLogs, [
    Query.equal('actionType', 'APPEAL'), Query.equal('targetId', uid), Query.greaterThan('$createdAt', new Date(Date.now() - DAY).toISOString()),
  ]);
  if (recent >= 3) return fail(res, 429, 'You have already sent appeals today. An admin will review them.');
  await audit(svc.tables, { actor: row.fullName, action: 'APPEAL', target: uid, details: `Appeal Message: ${message}` }, log);
  return res.json({ ok: true });
}

async function requestPayment({ res, input, svc, uid }) {
  if (typeof input.jobId !== 'string' || !ID_PATTERN.test(input.jobId)) return fail(res, 400, 'Invalid job.');
  const amount = validateAmount(input.amount);
  if (amount === null) return fail(res, 400, 'Enter a valid amount.');
  const { tables } = svc;
  const job = await getRowOrNull(tables, ids.jobs, input.jobId);
  if (!job || job.printerId !== uid) return fail(res, 404, 'Job not found.');
  if (!job.customerId || !ID_PATTERN.test(job.customerId)) return fail(res, 400, 'This customer cannot receive payment requests.');
  const { row: profile } = await loadProfile(tables, uid);
  if (!profile) return fail(res, 404, 'Profile not found.');
  if (profile.status === 'suspended') return fail(res, 403, 'Your account is suspended.');

  const printerRole = Role.user(uid);
  const receipt = await tables.createRow({
    databaseId: ids.db,
    tableId: ids.receipts,
    rowId: ID.unique(),
    data: {
      jobId: job.$id,
      printerId: uid,
      customerName: job.customerName,
      customerId: job.customerId,
      amount,
      status: 'requested',
      printerName: profile.fullName,
    },
    permissions: [
      Permission.read(printerRole), Permission.update(printerRole), Permission.delete(printerRole),
      Permission.read(Role.user(job.customerId)),
    ],
  });
  return res.json({ ok: true, receipt });
}

async function confirmPayment({ res, input, svc, uid }) {
  if (typeof input.receiptId !== 'string' || !ID_PATTERN.test(input.receiptId)) return fail(res, 400, 'Invalid receipt.');
  const receipt = await getRowOrNull(svc.tables, ids.receipts, input.receiptId);
  if (!receipt || receipt.printerId !== uid) return fail(res, 404, 'Receipt not found.');
  if (receipt.status !== 'uploaded' && receipt.status !== 'confirmed') return fail(res, 400, 'No receipt has been uploaded yet.');
  const row = await svc.tables.updateRow({
    databaseId: ids.db, tableId: ids.receipts, rowId: receipt.$id,
    data: { status: 'confirmed', confirmedAt: new Date().toISOString() },
  });
  return res.json({ ok: true, receipt: row });
}

async function deleteAccount({ res, log, input, svc, uid }) {
  if (input.confirm !== 'DELETE') return fail(res, 400, 'Type DELETE to confirm.');
  const { tables, storage, users } = svc;

  const jobs = [];
  for await (const row of allRows(tables, ids.jobs, [Query.equal('printerId', uid), Query.select(['$id', 'fileId', 'customerPhotoId'])])) jobs.push(row);
  for (const job of jobs) {
    await deleteFileQuietly(storage, job.fileId, log);
    await deleteFileQuietly(storage, job.customerPhotoId, log);
    await tables.deleteRow({ databaseId: ids.db, tableId: ids.jobs, rowId: job.$id });
  }
  const receipts = [];
  for await (const row of allRows(tables, ids.receipts, [Query.equal('printerId', uid), Query.select(['$id', 'fileId'])])) receipts.push(row);
  for (const receipt of receipts) {
    await deleteFileQuietly(storage, receipt.fileId, log);
    await tables.deleteRow({ databaseId: ids.db, tableId: ids.receipts, rowId: receipt.$id });
  }
  const { row, legacy } = await loadProfile(tables, uid);
  for (const r of [row, ...legacy].filter(Boolean)) {
    try {
      await tables.deleteRow({ databaseId: ids.db, tableId: ids.printers, rowId: r.$id });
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
  log(`account ${uid} deleted (${jobs.length} jobs, ${receipts.length} receipts)`);
  return res.json({ ok: true });
}

export default async (ctx) => {
  const uid = callerId(ctx.req);
  if (!uid) return fail(ctx.res, 401, 'Please sign in again.');
  let svc;
  try {
    svc = services(ctx.req);
  } catch (err) {
    ctx.error(err.message);
    return fail(ctx.res, 500, 'The service is not configured correctly.');
  }
  let user;
  try {
    user = await svc.users.get({ userId: uid });
  } catch (err) {
    ctx.error(`users.get failed: ${err.message}`);
    return fail(ctx.res, 500, 'Something went wrong. Please try again.');
  }
  // Anonymous customer sessions and admin accounts are not printers.
  if (!user.email || (user.labels || []).includes('admin')) return fail(ctx.res, 403, 'Only printer accounts can do this.');
  if (!user.status) return fail(ctx.res, 403, 'This account is disabled.');
  return dispatch({ ...ctx, svc, uid, user }, {
    saveProfile, setTourSeen, appeal, requestPayment, confirmPayment, deleteAccount,
  });
};
