#!/usr/bin/env node
// Provision (or update) PRINTA's Appwrite backend: tables, columns, indexes,
// permissions, the uploads bucket and the four Functions. Safe to re-run: it
// creates what is missing and updates settings, and never deletes data or
// columns.
//
// Usage (from the repo root, with an API key created in the Appwrite console
// under Overview > Integrations > API keys, scopes: databases, tables, columns,
// indexes, buckets, functions, rows — "all scopes" is simplest for this one-off):
//
//   APPWRITE_API_KEY=... npm run provision                  # everything + deploy functions
//   APPWRITE_API_KEY=... npm run provision -- --no-deploy   # settings only
//   APPWRITE_API_KEY=... npm run provision -- --only=functions
//
// Never commit the API key. Delete it from the console when you are done.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import {
  Client, TablesDB, Storage, Functions, Permission, Role, AppwriteException,
} from 'node-appwrite';
import { InputFile } from 'node-appwrite/file';
import { DEFAULTS } from '../shared/config.js';
import { ALLOWED_EXTENSIONS, LIMITS } from '../shared/validation.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = (k) => process.env[k] || DEFAULTS[k];
const args = process.argv.slice(2);
const deploy = !args.includes('--no-deploy');
const only = (args.find((a) => a.startsWith('--only=')) || '').slice(7) || null;
const want = (part) => !only || only === part;

if (!process.env.APPWRITE_API_KEY) {
  console.error('Set APPWRITE_API_KEY (a server API key from the Appwrite console). Never commit it.');
  process.exit(1);
}

const client = new Client()
  .setEndpoint(env('APPWRITE_ENDPOINT'))
  .setProject(env('APPWRITE_PROJECT_ID'))
  .setKey(process.env.APPWRITE_API_KEY);
const tables = new TablesDB(client);
const storage = new Storage(client);
const functions = new Functions(client);
const databaseId = env('APPWRITE_DATABASE_ID');

const is404 = (e) => e instanceof AppwriteException && e.code === 404;
const is409 = (e) => e instanceof AppwriteException && e.code === 409;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- schema ------------------------------------------------------------------

const v = (key, size) => ({ key, type: 'varchar', size });
const SCHEMA = [
  {
    id: env('PRINTERS_TABLE_ID'),
    name: 'printers',
    // No table-level permissions: rows are written only by the save-profile
    // function and each row is readable only by its owner.
    permissions: [],
    columns: [
      v('uid', 36), v('email', 320), v('fullName', 100), v('phoneNumber', 20),
      v('businessAddress', 200), v('bankName', 64), v('accountNumber', 10), v('accountName', 100),
      { key: 'termsAcceptedAt', type: 'datetime' }, v('termsVersion', 20),
    ],
    indexes: [{ key: 'idx_uid', type: 'key', columns: ['uid'] }],
  },
  {
    id: env('PUBLIC_PROFILES_TABLE_ID'),
    name: 'printer_public',
    // Rows are created by save-profile with read("any"); nobody can write directly.
    permissions: [],
    columns: [
      v('fullName', 100), v('businessAddress', 200), v('bankName', 64), v('accountNumber', 10),
      v('accountName', 100), { key: 'priceBw', type: 'integer', min: 0, max: LIMITS.PRICE_MAX },
      { key: 'priceColor', type: 'integer', min: 0, max: LIMITS.PRICE_MAX },
      { key: 'acceptingJobs', type: 'boolean', default: true }, { key: 'verified', type: 'boolean', default: false },
      { key: 'bankDetailsUpdatedAt', type: 'datetime' },
    ],
    indexes: [],
  },
  {
    id: env('JOBS_TABLE_ID'),
    name: 'jobs',
    // Rows are created only by submit-job, with per-row permissions for the printer
    // (read/update/delete) and the customer who sent it (read).
    permissions: [],
    columns: [
      v('printerId', 36), v('customerName', 80), v('fileName', 160), v('fileId', 36), v('fileUrl', 500),
      { key: 'fileSize', type: 'integer', min: 0 }, v('mimeType', 128), v('status', 16),
      { key: 'paid', type: 'boolean', default: false }, { key: 'saved', type: 'boolean', default: false },
      { key: 'expiresAt', type: 'datetime' }, v('reference', 12),
      { key: 'copies', type: 'integer', min: 1, max: LIMITS.MAX_COPIES }, v('colorMode', 8),
      { key: 'notes', type: 'text' }, v('submitterId', 36), v('ipHash', 32),
    ],
    indexes: [
      { key: 'idx_printer_created', type: 'key', columns: ['printerId', '$createdAt'] },
      { key: 'idx_submitter_created', type: 'key', columns: ['submitterId', '$createdAt'] },
      { key: 'idx_ip_created', type: 'key', columns: ['ipHash', '$createdAt'] },
      { key: 'idx_file', type: 'key', columns: ['fileId'] },
      { key: 'idx_created', type: 'key', columns: ['$createdAt'] },
      { key: 'idx_reference', type: 'key', columns: ['reference'] },
    ],
  },
];

async function createColumn(tableId, c) {
  const base = { databaseId, tableId, key: c.key, required: false };
  switch (c.type) {
    case 'varchar': return tables.createVarcharColumn({ ...base, size: c.size });
    case 'text': return tables.createTextColumn(base);
    case 'integer': return tables.createIntegerColumn({ ...base, min: c.min, max: c.max });
    case 'boolean': return tables.createBooleanColumn({ ...base, xdefault: c.default ?? null });
    case 'datetime': return tables.createDatetimeColumn(base);
    default: throw new Error(`unknown column type ${c.type}`);
  }
}

async function waitForColumns(tableId, keys) {
  for (let i = 0; i < 60; i++) {
    const list = await tables.listColumns({ databaseId, tableId });
    const pending = list.columns.filter((c) => keys.includes(c.key) && c.status !== 'available');
    const failed = pending.filter((c) => c.status === 'failed');
    if (failed.length) throw new Error(`columns failed in ${tableId}: ${failed.map((c) => c.key).join(', ')}`);
    if (pending.length === 0) return;
    await sleep(1000);
  }
  throw new Error(`timed out waiting for columns in ${tableId}`);
}

async function provisionTables() {
  for (const t of SCHEMA) {
    let exists = true;
    try {
      await tables.getTable({ databaseId, tableId: t.id });
    } catch (e) {
      if (!is404(e)) throw e;
      exists = false;
    }
    if (exists) {
      await tables.updateTable({ databaseId, tableId: t.id, name: t.name, permissions: t.permissions, rowSecurity: true, enabled: true });
      console.log(`table ${t.id}: updated permissions (row security on, no table-level access)`);
    } else {
      await tables.createTable({ databaseId, tableId: t.id, name: t.name, permissions: t.permissions, rowSecurity: true, enabled: true });
      console.log(`table ${t.id}: created`);
    }

    const existing = new Set((await tables.listColumns({ databaseId, tableId: t.id, queries: [] })).columns.map((c) => c.key));
    const added = [];
    for (const c of t.columns) {
      if (existing.has(c.key)) continue;
      await createColumn(t.id, c);
      added.push(c.key);
    }
    if (added.length) {
      console.log(`table ${t.id}: adding columns ${added.join(', ')}`);
      await waitForColumns(t.id, added);
    }

    const existingIdx = new Set((await tables.listIndexes({ databaseId, tableId: t.id })).indexes.map((i) => i.key));
    for (const idx of t.indexes) {
      if (existingIdx.has(idx.key)) continue;
      try {
        await tables.createIndex({ databaseId, tableId: t.id, key: idx.key, type: idx.type, columns: idx.columns });
        console.log(`table ${t.id}: index ${idx.key} created`);
      } catch (e) {
        console.warn(`table ${t.id}: could not create index ${idx.key}: ${e.message}`);
      }
    }
  }
}

// --- storage -----------------------------------------------------------------

async function provisionBucket() {
  const bucketId = env('UPLOADS_BUCKET_ID');
  const current = await storage.getBucket({ bucketId });
  const settings = {
    bucketId,
    name: current.name,
    // Any signed-in session (customers use anonymous sessions) may upload.
    // Nobody gets bucket-wide read: each file's own permissions decide.
    permissions: [Permission.create(Role.users())],
    fileSecurity: true,
    enabled: true,
    maximumFileSize: LIMITS.MAX_FILE_BYTES,
    allowedFileExtensions: [...ALLOWED_EXTENSIONS],
    compression: 'none',
    encryption: true,
    antivirus: true,
    transformations: false,
  };
  try {
    await storage.updateBucket(settings);
  } catch (e) {
    // Antivirus or encryption may not be available on every plan.
    console.warn(`bucket: ${e.message}; retrying without antivirus`);
    await storage.updateBucket({ ...settings, antivirus: false });
  }
  console.log(`bucket ${bucketId}: private, ${LIMITS.MAX_FILE_BYTES / 1024 / 1024} MB max, ${ALLOWED_EXTENSIONS.length} file types, encrypted`);
}

// --- functions ---------------------------------------------------------------

const FUNCTIONS = [
  {
    id: env('FN_SUBMIT_JOB'), name: 'submit-job', execute: [Role.users()], timeout: 60,
    scopes: ['rows.read', 'rows.write', 'files.read', 'files.write', 'users.read'],
    secretVars: ['IP_HASH_SALT'],
  },
  {
    id: env('FN_SAVE_PROFILE'), name: 'save-profile', execute: [Role.users()], timeout: 30,
    scopes: ['rows.read', 'rows.write', 'users.read'],
  },
  {
    id: env('FN_DELETE_ACCOUNT'), name: 'delete-account', execute: [Role.users()], timeout: 300,
    scopes: ['rows.read', 'rows.write', 'files.read', 'files.write', 'users.read', 'users.write'],
  },
  {
    id: env('FN_CLEANUP'), name: 'cleanup', execute: [], timeout: 900, schedule: '17 * * * *',
    scopes: ['rows.read', 'rows.write', 'files.read', 'files.write', 'users.read', 'users.write'],
  },
];

async function provisionFunctions() {
  execFileSync(process.execPath, [join(root, 'scripts/sync-functions.mjs')], { stdio: 'inherit' });
  for (const f of FUNCTIONS) {
    const settings = {
      functionId: f.id,
      name: f.name,
      runtime: 'node-22',
      execute: f.execute,
      events: [],
      schedule: f.schedule || '',
      timeout: f.timeout,
      enabled: true,
      logging: true,
      entrypoint: 'src/main.js',
      commands: 'npm install --omit=dev',
      scopes: f.scopes,
    };
    try {
      await functions.get({ functionId: f.id });
      await functions.update(settings);
      console.log(`function ${f.id}: updated`);
    } catch (e) {
      if (!is404(e)) throw e;
      await functions.create(settings);
      console.log(`function ${f.id}: created`);
    }

    for (const key of f.secretVars || []) {
      const vars = await functions.listVariables({ functionId: f.id });
      if (vars.variables.some((x) => x.key === key)) continue;
      try {
        await functions.createVariable({
          functionId: f.id, variableId: key.toLowerCase().replace(/_/g, '-'), key,
          value: randomBytes(32).toString('hex'), secret: true,
        });
        console.log(`function ${f.id}: generated secret ${key}`);
      } catch (e) {
        if (!is409(e)) throw e;
      }
    }

    if (deploy) {
      const dir = join(root, 'functions', f.name);
      if (!existsSync(join(dir, 'src/main.js'))) throw new Error(`missing ${dir}/src/main.js`);
      const tmp = mkdtempSync(join(tmpdir(), 'printa-fn-'));
      const archive = join(tmp, `${f.name}.tar.gz`);
      try {
        execFileSync('tar', ['-czf', archive, '--exclude=node_modules', '-C', dir, '.']);
        const deployment = await functions.createDeployment({
          functionId: f.id,
          code: InputFile.fromPath(archive, `${f.name}.tar.gz`),
          activate: true,
          entrypoint: 'src/main.js',
          commands: 'npm install --omit=dev',
        });
        console.log(`function ${f.id}: deployment ${deployment.$id} started (builds in the background)`);
      } finally {
        rmSync(tmp, { recursive: true, force: true });
      }
    }
  }
}

try {
  if (want('tables')) await provisionTables();
  if (want('bucket')) await provisionBucket();
  if (want('functions')) await provisionFunctions();
  console.log('\nDone. Next: see SETUP.md for the console-only settings and the one-off migration.');
} catch (e) {
  console.error(`\nProvisioning failed: ${e.message}`);
  process.exit(1);
}
