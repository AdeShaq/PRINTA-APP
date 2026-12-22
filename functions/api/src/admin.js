// admin scope: the admin portal's only door to data. Every action checks the
// caller is an admin with the right permission, and the server (not the
// browser) writes the audit log.
//
// Who is an admin:
//   - Master admin: a normal Appwrite account (email + password) with the
//     labels "admin" and "master", added in the Appwrite console.
//   - Staff: sign in with their name + a 6-digit access code created by the
//     master admin. Codes are stored only as a keyed hash (ADMIN_CODE_PEPPER).
//     A successful login returns a one-time token the browser exchanges for an
//     Appwrite session on a dedicated user "adm_<codeRowId>" labelled "admin".
//
// `login` is the only action callable without a session; it is rate limited.

import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { ID, Permission, Role } from 'node-appwrite';
import {
  services, ids, callerId, fail, allRows, countRows, getRowOrNull, callerIpHash, deleteFileQuietly, audit, dispatch,
  isNotFound, Query,
} from './lib/server.js';
import {
  cleanText, validateAccessCodeInput, validateBroadcast, ADMIN_PERMISSIONS, ID_PATTERN,
} from './shared/validation.js';
import { ADMIN_LABEL, MASTER_LABEL } from './shared/config.js';

const MINUTE = 60 * 1000;
const LOGIN_WINDOW_MINUTES = 15;
const LOGIN_MAX_FAILURES = 5;

function codeHash(code) {
  const pepper = process.env.ADMIN_CODE_PEPPER;
  if (!pepper) throw new Error('ADMIN_CODE_PEPPER is not set');
  return createHmac('sha256', pepper).update(String(code)).digest('hex');
}

function sameText(a, b) {
  const x = Buffer.from(String(a).toLowerCase());
  const y = Buffer.from(String(b).toLowerCase());
  return x.length === y.length && timingSafeEqual(x, y);
}

const staffUserId = (codeRowId) => `adm_${codeRowId}`.slice(0, 36);

/** Resolve the calling admin, or null. */
async function resolveAdmin(svc, uid) {
  if (!uid) return null;
  let user;
  try {
    user = await svc.users.get({ userId: uid });
  } catch {
    return null;
  }
  const labels = user.labels || [];
  if (!user.status || !labels.includes(ADMIN_LABEL)) return null;
  if (labels.includes(MASTER_LABEL)) {
    return { id: uid, name: user.name || 'Master Admin', role: 'master', permissions: ['*'] };
  }
  if (!uid.startsWith('adm_')) return null;
  const code = await getRowOrNull(svc.tables, ids.accessCodes, uid.slice(4));
  if (!code || code.isActive !== true) return null;
  let permissions = [];
  try {
    permissions = JSON.parse(code.permissions);
  } catch {
    permissions = [];
  }
  permissions = Array.isArray(permissions) ? permissions.filter((p) => ADMIN_PERMISSIONS.includes(p)) : [];
  return { id: uid, name: code.assigneeName, role: code.role, permissions };
}

const can = (admin, permission) => admin.role === 'master' || admin.permissions.includes(permission);

// --- actions -------------------------------------------------------------------

async function login({ req, res, log, input, svc }) {
  const name = cleanText(input.name);
  const code = String(input.code ?? '').trim();
  const ipHash = callerIpHash(req) || 'unknown';
  const { tables, users } = svc;
  const since = new Date(Date.now() - LOGIN_WINDOW_MINUTES * MINUTE).toISOString();
  const failures = await countRows(tables, ids.adminLogs, [
    Query.equal('actionType', 'LOGIN_FAILED'), Query.equal('targetId', ipHash), Query.greaterThan('$createdAt', since),
  ]);
  if (failures >= LOGIN_MAX_FAILURES) return fail(res, 429, 'Too many attempts. Please wait 15 minutes and try again.');

  const failed = async () => {
    await audit(tables, { actor: name.slice(0, 100) || 'unknown', action: 'LOGIN_FAILED', target: ipHash, details: 'Invalid admin credentials.' }, log);
    return fail(res, 401, 'Invalid credentials.');
  };
  if (!name || !/^\d{6}$/.test(code)) return failed();

  const matches = await tables.listRows({
    databaseId: ids.db, tableId: ids.accessCodes,
    queries: [Query.equal('codeHash', codeHash(code)), Query.equal('isActive', true), Query.limit(5)],
  });
  const row = matches.rows.find((r) => sameText(r.assigneeName, name));
  if (!row) return failed();

  const userId = staffUserId(row.$id);
  try {
    await users.get({ userId });
  } catch (err) {
    if (!isNotFound(err)) throw err;
    await users.create({ userId, name: row.assigneeName });
  }
  await users.updateName({ userId, name: row.assigneeName });
  await users.updateLabels({ userId, labels: [ADMIN_LABEL] });
  const token = await users.createToken({ userId, length: 64, expire: 120 });
  await audit(tables, { actor: row.assigneeName, action: 'LOGIN', target: 'System', details: 'Delegated admin logged in.' }, log);
  return res.json({ ok: true, userId, secret: token.secret });
}

async function me({ res, admin }) {
  return res.json({ ok: true, admin: { name: admin.name, role: admin.role, permissions: admin.permissions } });
}

async function stats({ res, svc }) {
  const { tables, storage } = svc;
  const [printers, pending, completed, all, files] = await Promise.all([
    countRows(tables, ids.printers, []),
    countRows(tables, ids.jobs, [Query.equal('status', 'pending')]),
    countRows(tables, ids.jobs, [Query.equal('status', 'completed')]),
    countRows(tables, ids.jobs, []),
    storage.listFiles({ bucketId: ids.bucket, queries: [Query.limit(1)] }).then((r) => r.total),
  ]);
  return res.json({
    ok: true,
    stats: {
      totalPrinters: printers,
      activeJobs: pending,
      storageUsedGB: files,
      successRate: all > 0 ? Math.round((completed / all) * 100) : 100,
      totalFiles: files,
    },
  });
}

async function listPrinters({ res, input, svc }) {
  const limit = Math.min(Math.max(Number(input.limit) || 100, 1), 100);
  const offset = Math.max(Number(input.offset) || 0, 0);
  const search = cleanText(input.search ?? '').toLowerCase();
  // Small tables: filter in memory so search works without a full-text index.
  const rows = [];
  for await (const row of allRows(svc.tables, ids.printers, [Query.orderDesc('$createdAt')], 5000)) rows.push(row);
  const filtered = search
    ? rows.filter((r) => [r.fullName, r.email, r.printerCode].some((v) => String(v || '').toLowerCase().includes(search)))
    : rows;
  return res.json({ ok: true, total: filtered.length, documents: filtered.slice(offset, offset + limit) });
}

async function setPrinterStatus({ res, log, input, svc, admin }) {
  const action = input.statusAction;
  const next = { verify: 'verified', suspend: 'suspended', unsuspend: 'verified' }[action];
  if (!next) return fail(res, 400, 'Unknown status change.');
  if (typeof input.printerId !== 'string' || !ID_PATTERN.test(input.printerId)) return fail(res, 400, 'Invalid printer.');
  const { tables, users } = svc;
  // Accept a private row ID (old rows had random IDs) or the printer's user ID.
  let row = await getRowOrNull(tables, ids.printers, input.printerId);
  if (!row) {
    const found = await tables.listRows({ databaseId: ids.db, tableId: ids.printers, queries: [Query.equal('uid', input.printerId), Query.limit(1)] });
    row = found.rows[0] || null;
  }
  if (!row) return fail(res, 404, 'Printer not found.');
  await tables.updateRow({ databaseId: ids.db, tableId: ids.printers, rowId: row.$id, data: { status: next } });
  const pub = await getRowOrNull(tables, ids.publicProfiles, row.uid);
  if (pub) await tables.updateRow({ databaseId: ids.db, tableId: ids.publicProfiles, rowId: row.uid, data: { status: next } });
  if (next === 'suspended') await users.deleteSessions({ userId: row.uid }).catch(() => {});
  const logAction = { verify: 'VERIFY_PRINTER', suspend: 'SUSPEND_PRINTER', unsuspend: 'UNSUSPEND_PRINTER' }[action];
  await audit(tables, { actor: admin.name, action: logAction, target: row.$id, details: `Printer ${row.fullName} set to ${next}.` }, log);
  return res.json({ ok: true });
}

async function listLogs({ res, input, svc }) {
  const limit = Math.min(Math.max(Number(input.limit) || 100, 1), 1000);
  const rows = [];
  for await (const row of allRows(svc.tables, ids.adminLogs, [Query.orderDesc('$createdAt')], limit)) rows.push(row);
  return res.json({ ok: true, total: rows.length, documents: rows });
}

async function health({ res, svc }) {
  const { tables, storage } = svc;
  const [database, files] = await Promise.all([
    tables.listRows({ databaseId: ids.db, tableId: ids.printers, queries: [Query.limit(1)] }).then(() => true).catch(() => false),
    storage.listFiles({ bucketId: ids.bucket, queries: [Query.limit(1)] }).then(() => true).catch(() => false),
  ]);
  const since = new Date(Date.now() - 24 * 60 * MINUTE).toISOString();
  const recent = [];
  for await (const row of allRows(tables, ids.adminLogs, [Query.greaterThan('$createdAt', since)], 500)) recent.push(row);
  const adminActions = recent.filter((r) => !['LOGIN_FAILED', 'APPEAL'].includes(r.actionType));
  return res.json({
    ok: true,
    health: {
      database, storage: files,
      dailyActions: adminActions.length,
      activeAdmins: new Set(adminActions.map((r) => r.adminName)).size,
    },
  });
}

async function listFiles({ res, input, svc }) {
  const limit = Math.min(Math.max(Number(input.limit) || 50, 1), 100);
  const offset = Math.max(Number(input.offset) || 0, 0);
  const page = await svc.storage.listFiles({
    bucketId: ids.bucket, queries: [Query.limit(limit), Query.offset(offset), Query.orderDesc('$createdAt')],
  });
  // Names and sizes only: admins never get the files' content through this list.
  return res.json({
    ok: true, total: page.total,
    files: page.files.map((f) => ({ $id: f.$id, name: f.name, mimeType: f.mimeType, sizeOriginal: f.sizeOriginal, $createdAt: f.$createdAt })),
  });
}

async function deleteFile({ res, log, input, svc, admin }) {
  if (typeof input.fileId !== 'string' || !ID_PATTERN.test(input.fileId)) return fail(res, 400, 'Invalid file.');
  await deleteFileQuietly(svc.storage, input.fileId, log);
  await audit(svc.tables, { actor: admin.name, action: 'DELETE_FILE', target: input.fileId, details: 'Admin deleted file manually.' }, log);
  return res.json({ ok: true });
}

async function listBroadcasts({ res, input, svc }) {
  const limit = Math.min(Math.max(Number(input.limit) || 20, 1), 100);
  const page = await svc.tables.listRows({
    databaseId: ids.db, tableId: ids.broadcasts, queries: [Query.orderDesc('$createdAt'), Query.limit(limit)],
  });
  return res.json({ ok: true, total: page.total, documents: page.rows });
}

async function sendBroadcast({ res, log, input, svc, admin }) {
  const parsed = validateBroadcast(input);
  if (!parsed.ok) return fail(res, 400, Object.values(parsed.errors)[0]);
  const row = await svc.tables.createRow({
    databaseId: ids.db, tableId: ids.broadcasts, rowId: ID.unique(),
    data: { ...parsed.value, active: true, expiresAt: new Date(Date.now() + 24 * 60 * MINUTE).toISOString() },
    permissions: [Permission.read(Role.users())],
  });
  await audit(svc.tables, { actor: admin.name, action: 'SEND_BROADCAST', target: row.$id, details: parsed.value.message.slice(0, 200) }, log);
  return res.json({ ok: true, broadcast: row });
}

async function expireBroadcast({ res, log, input, svc, admin }) {
  if (typeof input.broadcastId !== 'string' || !ID_PATTERN.test(input.broadcastId)) return fail(res, 400, 'Invalid broadcast.');
  await svc.tables.updateRow({ databaseId: ids.db, tableId: ids.broadcasts, rowId: input.broadcastId, data: { active: false } });
  await audit(svc.tables, { actor: admin.name, action: 'EXPIRE_BROADCAST', target: input.broadcastId, details: 'Broadcast manually expired.' }, log);
  return res.json({ ok: true });
}

async function exportData({ res, log, input, svc, admin }) {
  const type = input.type;
  const rows = [];
  if (type === 'printers') {
    for await (const d of allRows(svc.tables, ids.printers, [], 5000)) {
      rows.push({ ID: d.$id, Name: d.fullName, Email: d.email, Phone: d.phoneNumber, Status: d.status || 'Pending', Joined: d.$createdAt });
    }
  } else if (type === 'jobs') {
    for await (const d of allRows(svc.tables, ids.jobs, [], 5000)) {
      rows.push({ ID: d.$id, Customer: d.customerName, File: d.fileName, PrinterID: d.printerId, Status: d.status, Type: d.jobType, Date: d.$createdAt });
    }
  } else if (type === 'logs') {
    for await (const d of allRows(svc.tables, ids.adminLogs, [Query.orderDesc('$createdAt')], 5000)) {
      rows.push({ Time: d.$createdAt, Admin: d.adminName, Action: d.actionType, Target: d.targetId, Details: d.details });
    }
  } else {
    return fail(res, 400, 'Unknown export.');
  }
  await audit(svc.tables, { actor: admin.name, action: 'EXPORT_DATA', target: type, details: `Exported ${rows.length} ${type} rows.` }, log);
  return res.json({ ok: true, rows });
}

function publicCode(row) {
  return { $id: row.$id, $createdAt: row.$createdAt, assigneeName: row.assigneeName, role: row.role, permissions: row.permissions, isActive: row.isActive, code: row.code };
}

async function listAccessCodes({ res, svc }) {
  const rows = [];
  for await (const row of allRows(svc.tables, ids.accessCodes, [Query.orderDesc('$createdAt')], 500)) rows.push(publicCode(row));
  return res.json({ ok: true, total: rows.length, documents: rows });
}

async function createAccessCode({ res, log, input, svc, admin }) {
  const parsed = validateAccessCodeInput(input);
  if (!parsed.ok) return fail(res, 400, Object.values(parsed.errors)[0]);
  const code = String(randomInt(100000, 1000000));
  const row = await svc.tables.createRow({
    databaseId: ids.db, tableId: ids.accessCodes, rowId: ID.unique(),
    data: {
      // Only a hint is stored in clear; the code itself is shown once, now.
      code: `****${code.slice(-2)}`,
      codeHash: codeHash(code),
      assigneeName: parsed.value.assigneeName,
      role: parsed.value.role,
      permissions: JSON.stringify(parsed.value.permissions),
      isActive: true,
      createdBy: admin.name,
    },
    permissions: [],
  });
  await audit(svc.tables, { actor: admin.name, action: 'CREATE_ACCESS_CODE', target: row.$id, details: `Access code for ${parsed.value.assigneeName} (${parsed.value.role}).` }, log);
  return res.json({ ok: true, code, accessCode: publicCode(row) });
}

async function toggleAccessCode({ res, log, input, svc, admin }) {
  if (typeof input.codeId !== 'string' || !ID_PATTERN.test(input.codeId)) return fail(res, 400, 'Invalid code.');
  const row = await getRowOrNull(svc.tables, ids.accessCodes, input.codeId);
  if (!row) return fail(res, 404, 'Code not found.');
  const isActive = !row.isActive;
  await svc.tables.updateRow({ databaseId: ids.db, tableId: ids.accessCodes, rowId: row.$id, data: { isActive } });
  if (!isActive) await svc.users.deleteSessions({ userId: staffUserId(row.$id) }).catch(() => {});
  await audit(svc.tables, { actor: admin.name, action: 'TOGGLE_ACCESS_CODE', target: row.$id, details: `Access code ${isActive ? 'activated' : 'deactivated'}.` }, log);
  return res.json({ ok: true, isActive });
}

async function deleteAccessCode({ res, log, input, svc, admin }) {
  if (typeof input.codeId !== 'string' || !ID_PATTERN.test(input.codeId)) return fail(res, 400, 'Invalid code.');
  await svc.tables.deleteRow({ databaseId: ids.db, tableId: ids.accessCodes, rowId: input.codeId }).catch((err) => {
    if (!isNotFound(err)) throw err;
  });
  await svc.users.delete({ userId: staffUserId(input.codeId) }).catch(() => {});
  await audit(svc.tables, { actor: admin.name, action: 'DELETE_ACCESS_CODE', target: input.codeId, details: 'Access code permanently revoked.' }, log);
  return res.json({ ok: true });
}

// Permission each action needs ('master' = master admin only, null = any admin).
const ACTIONS = {
  me: [me, null],
  stats: [stats, 'dashboard'],
  listPrinters: [listPrinters, 'vendors'],
  setPrinterStatus: [setPrinterStatus, 'vendors'],
  listLogs: [listLogs, 'logs'],
  health: [health, 'health'],
  listFiles: [listFiles, 'storage'],
  deleteFile: [deleteFile, 'storage'],
  listBroadcasts: [listBroadcasts, 'broadcasts'],
  sendBroadcast: [sendBroadcast, 'broadcasts'],
  expireBroadcast: [expireBroadcast, 'broadcasts'],
  exportData: [exportData, 'export'],
  listAccessCodes: [listAccessCodes, 'master'],
  createAccessCode: [createAccessCode, 'master'],
  toggleAccessCode: [toggleAccessCode, 'master'],
  deleteAccessCode: [deleteAccessCode, 'master'],
};

export default async (ctx) => {
  let svc;
  try {
    svc = services(ctx.req);
  } catch (err) {
    ctx.error(err.message);
    return fail(ctx.res, 500, 'The service is not configured correctly.');
  }
  const handlers = { login: (c) => login({ ...c, svc }) };
  for (const [name, [handler, permission]] of Object.entries(ACTIONS)) {
    handlers[name] = async (c) => {
      const admin = await resolveAdmin(svc, callerId(c.req));
      if (!admin) return fail(c.res, 401, 'Please sign in to the admin portal.');
      if (permission === 'master' ? admin.role !== 'master' : permission && !can(admin, permission)) {
        return fail(c.res, 403, 'You do not have permission to do this.');
      }
      return handler({ ...c, svc, admin });
    };
  }
  return dispatch(ctx, handlers);
};

export { codeHash as _codeHashForTests };
