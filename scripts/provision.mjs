#!/usr/bin/env node
// Provision (or update) PRINTA's Appwrite backend. Safe to re-run: it creates
// what is missing and updates settings; it never deletes data or columns.
//
// Two phases, so a live site on the previous app version keeps working until
// the new version is deployed:
//
//   additive  new tables/columns/indexes, bucket limits, the two Functions and
//             their secrets, code deployments. Nothing the old app relies on changes.
//   lockdown  remove table-level access (row security only), make the bucket
//             private. Run right after the new web app is live.
//
// Usage (API key with databases/tables/columns/indexes/rows/buckets/files/functions/users scopes):
//   APPWRITE_API_KEY=... node scripts/provision.mjs --phase=additive [--no-deploy]
//   APPWRITE_API_KEY=... node scripts/provision.mjs --phase=lockdown
//   APPWRITE_API_KEY=... node scripts/provision.mjs --migrate[=no-codes]
//
// Never commit the API key.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { Client, TablesDB, Storage, Functions, Permission, Role, AppwriteException } from 'node-appwrite';
import { InputFile } from 'node-appwrite/file';
import { DEFAULTS } from '../shared/config.js';
import { ALLOWED_EXTENSIONS, LIMITS } from '../shared/validation.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = (k) => process.env[k] || DEFAULTS[k];
const args = process.argv.slice(2);
const arg = (name) => (args.find((a) => a === `--${name}` || a.startsWith(`--${name}=`)) || '').split('=')[1] ?? (args.includes(`--${name}`) ? true : null);
const phase = arg('phase');
const deploy = !args.includes('--no-deploy');
const migrateArg = arg('migrate');

if (!process.env.APPWRITE_API_KEY) {
  console.error('Set APPWRITE_API_KEY. Never commit it.');
  process.exit(1);
}

const client = new Client().setEndpoint(env('APPWRITE_ENDPOINT')).setProject(env('APPWRITE_PROJECT_ID')).setKey(process.env.APPWRITE_API_KEY);
const tables = new TablesDB(client);
const storage = new Storage(client);
const functions = new Functions(client);
const databaseId = env('APPWRITE_DATABASE_ID');
const is404 = (e) => e instanceof AppwriteException && e.code === 404;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- schema (only columns this version adds; existing ones are left as they are) ---

const v = (key, size) => ({ key, type: 'varchar', size });
const SCHEMA = [
  {
    id: env('PRINTERS_TABLE_ID'), name: 'printers', lockdown: [],
    columns: [v('accountName', 100), { key: 'termsAcceptedAt', type: 'datetime' }, v('termsVersion', 20)],
    indexes: [{ key: 'idx_uid', columns: ['uid'] }],
  },
  {
    id: env('PUBLIC_PROFILES_TABLE_ID'), name: 'printer_public', lockdown: [],
    columns: [
      v('fullName', 255), v('businessAddress', 1000), v('phoneNumber', 32), v('bankName', 64), v('accountNumber', 16),
      v('accountName', 100), v('printerCode', 32), v('status', 16), { key: 'bankDetailsUpdatedAt', type: 'datetime' },
    ],
    indexes: [{ key: 'idx_code', columns: ['printerCode'] }],
  },
  {
    id: env('JOBS_TABLE_ID'), name: 'jobs', lockdown: [],
    columns: [{ key: 'fileSize', type: 'integer', min: 0 }, v('mimeType', 128), v('ipHash', 32)],
    indexes: [
      { key: 'idx_customer_created', columns: ['customerId', '$createdAt'] },
      { key: 'idx_ip_created', columns: ['ipHash', '$createdAt'] },
      { key: 'idx_printer_created', columns: ['printerId', '$createdAt'] },
      { key: 'idx_file', columns: ['fileId'] },
      { key: 'idx_photo', columns: ['customerPhotoId'] },
      { key: 'idx_created', columns: ['$createdAt'] },
    ],
  },
  {
    id: env('RECEIPTS_TABLE_ID'), name: 'receipts', lockdown: [],
    columns: [],
    indexes: [
      { key: 'idx_printer', columns: ['printerId'] },
      { key: 'idx_customer', columns: ['customerId'] },
      { key: 'idx_file', columns: ['fileId'] },
      { key: 'idx_created', columns: ['$createdAt'] },
      { key: 'idx_updated', columns: ['$updatedAt'] },
    ],
  },
  {
    id: env('ADMIN_LOGS_TABLE_ID'), name: 'admin_logs', lockdown: [],
    columns: [],
    indexes: [{ key: 'idx_action_target_created', columns: ['actionType', 'targetId', '$createdAt'] }, { key: 'idx_created', columns: ['$createdAt'] }],
  },
  {
    id: env('ADMIN_ACCESS_CODES_TABLE_ID'), name: 'admin_access_codes', lockdown: [],
    columns: [v('codeHash', 64)],
    indexes: [{ key: 'idx_code_hash', columns: ['codeHash'] }],
  },
  {
    id: env('ADMIN_BROADCASTS_TABLE_ID'), name: 'admin_broadcasts',
    // Printers read broadcasts as notifications; only the api function (admin scope) writes them.
    lockdown: [Permission.read(Role.users())], lockdownRowSecurity: false,
    columns: [], indexes: [],
  },
];

async function createColumn(tableId, c) {
  const base = { databaseId, tableId, key: c.key, required: false };
  if (c.type === 'varchar') return tables.createVarcharColumn({ ...base, size: c.size });
  if (c.type === 'integer') return tables.createIntegerColumn({ ...base, min: c.min, max: c.max });
  if (c.type === 'datetime') return tables.createDatetimeColumn(base);
  throw new Error(`unknown column type ${c.type}`);
}

async function waitForColumns(tableId, keys) {
  for (let i = 0; i < 90; i++) {
    const list = await tables.listColumns({ databaseId, tableId });
    const pending = list.columns.filter((c) => keys.includes(c.key) && c.status !== 'available');
    if (pending.some((c) => c.status === 'failed')) throw new Error(`columns failed in ${tableId}`);
    if (pending.length === 0) return;
    await sleep(1000);
  }
  throw new Error(`timed out waiting for columns in ${tableId}`);
}

async function additiveTables() {
  for (const t of SCHEMA) {
    try {
      await tables.getTable({ databaseId, tableId: t.id });
    } catch (e) {
      if (!is404(e)) throw e;
      // New table: born locked down (no table-level access, row security on).
      await tables.createTable({ databaseId, tableId: t.id, name: t.name, permissions: [], rowSecurity: true, enabled: true });
      console.log(`table ${t.id}: created`);
    }
    const existing = new Set((await tables.listColumns({ databaseId, tableId: t.id })).columns.map((c) => c.key));
    const added = [];
    for (const c of t.columns) {
      if (existing.has(c.key)) continue;
      await createColumn(t.id, c);
      added.push(c.key);
    }
    if (added.length) {
      console.log(`table ${t.id}: adding ${added.join(', ')}`);
      await waitForColumns(t.id, added);
    }
    const existingIdx = (await tables.listIndexes({ databaseId, tableId: t.id })).indexes;
    for (const idx of t.indexes) {
      const same = existingIdx.find((i) => i.key === idx.key || JSON.stringify(i.attributes ?? i.columns) === JSON.stringify(idx.columns));
      if (same) continue;
      try {
        await tables.createIndex({ databaseId, tableId: t.id, key: idx.key, type: 'key', columns: idx.columns });
        console.log(`table ${t.id}: index ${idx.key}`);
      } catch (e) {
        console.warn(`table ${t.id}: index ${idx.key} skipped: ${e.message}`);
      }
    }
  }
}

async function lockdownTables() {
  for (const t of SCHEMA) {
    const current = await tables.getTable({ databaseId, tableId: t.id });
    await tables.updateTable({
      databaseId, tableId: t.id, name: current.name, permissions: t.lockdown,
      rowSecurity: t.lockdownRowSecurity ?? true, enabled: true,
    });
    console.log(`table ${t.id}: table-level access ${t.lockdown.length ? t.lockdown.join(', ') : 'removed'}, row security ${t.lockdownRowSecurity ?? true}`);
  }
}

// --- storage --------------------------------------------------------------------

async function bucket(lockdown) {
  const bucketId = env('UPLOADS_BUCKET_ID');
  const current = await storage.getBucket({ bucketId });
  await storage.updateBucket({
    bucketId,
    name: current.name,
    // Lockdown: any signed-in session (customers use anonymous ones) may upload; nobody gets
    // bucket-wide read. Before lockdown the old permissions stay so the old app keeps working.
    permissions: lockdown ? [Permission.create(Role.users())] : current.$permissions,
    fileSecurity: true,
    enabled: true,
    maximumFileSize: LIMITS.MAX_FILE_BYTES,
    allowedFileExtensions: [...ALLOWED_EXTENSIONS],
    compression: 'none',
    encryption: true,
    antivirus: current.antivirus,
    transformations: false,
  });
  console.log(`bucket ${bucketId}: ${lockdown ? 'private (create: users)' : 'limits applied, permissions unchanged'}`);
}

// --- functions --------------------------------------------------------------------

const FUNCTIONS = [
  // One routed function for the web app (the free plan allows two functions).
  // admin login must work without a session, so anyone may execute it; every scope checks the caller itself.
  { id: env('FN_API'), dir: 'api', execute: [Role.any()], timeout: 120, secrets: ['IP_HASH_SALT', 'ADMIN_CODE_PEPPER'],
    scopes: ['rows.read', 'rows.write', 'files.read', 'files.write', 'users.read', 'users.write'] },
  { id: env('FN_CLEANUP'), dir: 'cleanup', execute: [], timeout: 900, interval: 60, secrets: ['ADMIN_CODE_PEPPER'],
    scopes: ['rows.read', 'rows.write', 'files.read', 'files.write', 'users.read', 'users.write'] },
];

// The same secret must be shared where two functions need it (the pepper hashes codes in api and cleanup).
const sharedSecrets = {};
async function secretValue(key) {
  if (sharedSecrets[key]) return sharedSecrets[key];
  for (const f of FUNCTIONS) {
    try {
      const vars = await functions.listVariables({ functionId: f.id });
      const found = vars.variables.find((x) => x.key === key && x.value);
      if (found) return (sharedSecrets[key] = found.value);
    } catch (e) {
      if (!is404(e)) throw e;
    }
  }
  return (sharedSecrets[key] = randomBytes(32).toString('hex'));
}

async function provisionFunctions() {
  execFileSync(process.execPath, [join(root, 'scripts/sync-functions.mjs')], { stdio: 'inherit' });
  // Resolve shared secrets before creating anything (secret values are write-only once stored).
  for (const key of ['IP_HASH_SALT', 'ADMIN_CODE_PEPPER']) await secretValue(key);
  for (const f of FUNCTIONS) {
    const settings = {
      functionId: f.id, name: f.dir, runtime: 'node-22', execute: f.execute, events: [], schedule: '', interval: f.interval || 0,
      timeout: f.timeout, enabled: true, logging: true, entrypoint: 'src/main.js', commands: 'npm install --omit=dev', scopes: f.scopes,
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
    const vars = await functions.listVariables({ functionId: f.id });
    for (const key of f.secrets || []) {
      if (vars.variables.some((x) => x.key === key)) continue;
      await functions.createVariable({ functionId: f.id, variableId: key.toLowerCase().replace(/_/g, '-'), key, value: sharedSecrets[key], secret: true });
      console.log(`function ${f.id}: secret ${key} set`);
    }
    if (deploy) {
      const dir = join(root, 'functions', f.dir);
      if (!existsSync(join(dir, 'src/main.js'))) throw new Error(`missing ${dir}/src/main.js`);
      const tmp = mkdtempSync(join(tmpdir(), 'printa-fn-'));
      const archive = join(tmp, `${f.dir}.tar.gz`);
      try {
        execFileSync('tar', ['-czf', archive, '--exclude=node_modules', '-C', dir, '.']);
        const d = await functions.createDeployment({
          functionId: f.id, code: InputFile.fromPath(archive, `${f.dir}.tar.gz`), activate: true,
          entrypoint: 'src/main.js', commands: 'npm install --omit=dev',
        });
        console.log(`function ${f.id}: deployment ${d.$id} building`);
      } finally {
        rmSync(tmp, { recursive: true, force: true });
      }
    }
  }
}

async function waitForDeployments() {
  for (const f of FUNCTIONS) {
    for (let i = 0; i < 120; i++) {
      const fn = await functions.get({ functionId: f.id });
      const status = fn.latestDeploymentStatus;
      if (status === 'ready' && fn.deploymentId === fn.latestDeploymentId) {
        console.log(`function ${f.id}: ready`);
        break;
      }
      if (status === 'failed') throw new Error(`function ${f.id}: build failed`);
      await sleep(3000);
    }
  }
}

async function migrate(codes) {
  const execution = await functions.createExecution({
    functionId: env('FN_CLEANUP'), body: JSON.stringify({ mode: 'migrate', codes }), async: false, path: '/', method: 'POST',
  });
  console.log(`migrate: ${execution.responseStatusCode} ${execution.responseBody}`);
  if (execution.responseStatusCode >= 400) throw new Error('migration failed');
}

try {
  if (phase === 'additive') {
    await additiveTables();
    await bucket(false);
    await provisionFunctions();
    if (deploy) await waitForDeployments();
  } else if (phase === 'lockdown') {
    await lockdownTables();
    await bucket(true);
  }
  if (migrateArg) await migrate(migrateArg !== 'no-codes');
  if (!phase && !migrateArg) console.log('Nothing to do: pass --phase=additive, --phase=lockdown or --migrate.');
  else console.log('\nDone.');
} catch (e) {
  console.error(`\nProvisioning failed: ${e.message}`);
  process.exit(1);
}
