// save-profile: create or update a printer's profile.
//
// Profiles are written only by this function, never directly by browsers, so
// the server validates every field (bank from an allowlist, 10-digit account
// number, phone format, lengths) and controls the "verified" badge.
//
// Two rows are kept per printer, both with the printer's user ID as row ID:
//   printers/{uid}        private: email, phone, terms acceptance (owner can read)
//   printer_public/{uid}  public: what customers see on the upload page (anyone can read)
//
// Actions:
//   { action: 'save', profile: {...}, acceptTerms?: true }  create or update
//   { action: 'sync' }  refresh the verified badge after email verification

import { Permission, Role } from 'node-appwrite';
import { services, ids, callerId, body, fail, isNotFound, allRows, Query } from './lib/server.js';
import { validateProfile } from './shared/validation.js';
import { LEGAL_VERSION } from './shared/config.js';

async function getRowOrNull(tables, tableId, rowId) {
  try {
    return await tables.getRow({ databaseId: ids.db, tableId, rowId });
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

export default async ({ req, res, log, error }) => {
  if (req.method !== 'POST') return fail(res, 405, 'Method not allowed.');
  const uid = callerId(req);
  if (!uid) return fail(res, 401, 'Please sign in again.');

  let svc;
  try {
    svc = services(req);
  } catch (err) {
    error(err.message);
    return fail(res, 500, 'The service is not configured correctly.');
  }
  const { tables, users } = svc;
  const input = body(req);

  let user;
  try {
    user = await users.get({ userId: uid });
  } catch (err) {
    error(`users.get failed: ${err.message}`);
    return fail(res, 500, 'Something went wrong. Please try again.');
  }
  // Anonymous (customer) sessions have no email and may not create printer profiles.
  if (!user.email) return fail(res, 403, 'Only printer accounts can have a profile.');
  if (!user.status) return fail(res, 403, 'This account is disabled.');

  const ownerOnlyRead = [Permission.read(Role.user(uid))];
  const publicRead = [Permission.read(Role.any())];

  try {
    const [existingPrivate, existingPublic] = await Promise.all([
      getRowOrNull(tables, ids.printers, uid),
      getRowOrNull(tables, ids.publicProfiles, uid),
    ]);

    if (input.action === 'sync') {
      if (!existingPublic) return fail(res, 404, 'Profile not found.');
      await tables.updateRow({
        databaseId: ids.db, tableId: ids.publicProfiles, rowId: uid,
        data: { verified: Boolean(user.emailVerification) },
      });
      return res.json({ ok: true, verified: Boolean(user.emailVerification) });
    }

    if (input.action !== 'save') return fail(res, 400, 'Unknown action.');

    const parsed = validateProfile(input.profile);
    if (!parsed.ok) return fail(res, 400, 'Please check the highlighted fields.', parsed.errors);
    const p = parsed.value;

    // Legacy profiles (created before this function existed) have random row IDs.
    const legacy = [];
    for await (const row of allRows(tables, ids.printers, [Query.equal('uid', uid)], 20)) {
      if (row.$id !== uid) legacy.push(row);
    }
    const isNew = !existingPrivate && legacy.length === 0;
    const termsAccepted = existingPrivate?.termsAcceptedAt || input.acceptTerms === true;
    if (!termsAccepted) {
      return fail(res, 400, 'Please accept the Terms of Service and Privacy Policy.', { acceptTerms: 'Required' });
    }

    const nowIso = new Date().toISOString();
    const bankChanged = existingPublic
      && (existingPublic.accountNumber !== p.accountNumber || existingPublic.bankName !== p.bankName);

    await tables.upsertRow({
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
        accountName: p.accountName,
        termsAcceptedAt: existingPrivate?.termsAcceptedAt || nowIso,
        termsVersion: existingPrivate?.termsVersion || LEGAL_VERSION,
      },
      permissions: ownerOnlyRead,
    });

    await tables.upsertRow({
      databaseId: ids.db,
      tableId: ids.publicProfiles,
      rowId: uid,
      data: {
        fullName: p.fullName,
        businessAddress: p.businessAddress,
        bankName: p.bankName,
        accountNumber: p.accountNumber,
        accountName: p.accountName,
        priceBw: p.priceBw,
        priceColor: p.priceColor,
        acceptingJobs: p.acceptingJobs,
        verified: Boolean(user.emailVerification),
        // Customers are warned when payment details changed recently (account-takeover signal).
        bankDetailsUpdatedAt: bankChanged ? nowIso : (existingPublic?.bankDetailsUpdatedAt || null),
      },
      permissions: publicRead,
    });

    for (const row of legacy) {
      await tables.deleteRow({ databaseId: ids.db, tableId: ids.printers, rowId: row.$id });
    }

    if (bankChanged) log(`bank details changed for ${uid}`);
    if (isNew) log(`profile created for ${uid}`);
    if (legacy.length) log(`migrated ${legacy.length} legacy profile row(s) for ${uid}`);

    return res.json({
      ok: true,
      profile: { uid, email: user.email, ...p, verified: Boolean(user.emailVerification) },
    });
  } catch (err) {
    error(`save-profile failed: ${err.message}`);
    return fail(res, 500, 'We could not save your profile. Please try again.');
  }
};
