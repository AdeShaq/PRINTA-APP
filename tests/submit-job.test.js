// Exercises the submit-job Function against an in-memory fake of the Appwrite
// server SDK, to prove the security checks hold: file ownership, real content
// type, printer status, rate limits and the permissions given to the result.
import { describe, it, expect, beforeEach, vi } from 'vitest';

const store = vi.hoisted(() => ({ users: {}, rows: {}, files: {}, fileBytes: {}, nextId: 1 }));

vi.mock('node-appwrite', () => {
  class AppwriteException extends Error {
    constructor(message, code) { super(message); this.code = code; }
  }
  const notFound = () => new AppwriteException('not found', 404);
  const table = (id) => (store.rows[id] ??= {});

  const matches = (row, q) => {
    const value = row[q.a];
    switch (q.m) {
      case 'equal': return Array.isArray(q.v) ? q.v.includes(value) : value === q.v;
      case 'greaterThan': return value > q.v;
      case 'lessThan': return value < q.v;
      default: return true;
    }
  };

  class Client { setEndpoint() { return this; } setProject() { return this; } setKey() { return this; } }
  class Users {
    async get({ userId }) { const u = store.users[userId]; if (!u) throw notFound(); return u; }
  }
  class TablesDB {
    async getRow({ tableId, rowId }) { const r = table(tableId)[rowId]; if (!r) throw notFound(); return r; }
    async listRows({ tableId, queries }) {
      const filters = queries.filter((q) => ['equal', 'greaterThan', 'lessThan'].includes(q.m));
      const rows = Object.values(table(tableId)).filter((r) => filters.every((q) => matches(r, q)));
      const limit = queries.find((q) => q.m === 'limit')?.v ?? 25;
      return { total: rows.length, rows: rows.slice(0, limit) };
    }
    async createRow({ tableId, rowId, data, permissions }) {
      const row = { ...data, $id: rowId, $createdAt: new Date().toISOString(), $permissions: permissions };
      table(tableId)[rowId] = row;
      return row;
    }
  }
  class Storage {
    async getFile({ fileId }) { const f = store.files[fileId]; if (!f) throw notFound(); return f; }
    async updateFile({ fileId, name, permissions }) { Object.assign(store.files[fileId], { name, $permissions: permissions }); return store.files[fileId]; }
    async deleteFile({ fileId }) { if (!store.files[fileId]) throw notFound(); delete store.files[fileId]; return {}; }
  }
  const q = (m) => (a, v) => ({ m, a, v });
  return {
    Client, Users, TablesDB, Storage, AppwriteException,
    Query: { equal: q('equal'), greaterThan: q('greaterThan'), lessThan: q('lessThan'), limit: (v) => ({ m: 'limit', v }), cursorAfter: (v) => ({ m: 'cursor', v }), select: (v) => ({ m: 'select', v }), orderAsc: (a) => ({ m: 'order', a }), orderDesc: (a) => ({ m: 'order', a }) },
    Permission: { read: (r) => `read("${r}")`, update: (r) => `update("${r}")`, delete: (r) => `delete("${r}")` },
    Role: { user: (id) => `user:${id}`, any: () => 'any', users: () => 'users' },
    ID: { unique: () => `row${store.nextId++}` },
  };
});

const { default: handler } = await import('../functions/submit-job/src/main.js');
const { DEFAULTS } = await import('../shared/config.js');

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, ...new Array(40).fill(0x20)]);
const HTML = new TextEncoder().encode('<html><body><script>steal()</script></body></html>');

function addFile(id, owner, { name = 'cv.pdf', bytes = PDF, size = 1000, ageMs = 0 } = {}) {
  store.files[id] = {
    $id: id, name, sizeOriginal: size, mimeType: 'application/pdf', chunksTotal: 1, chunksUploaded: 1,
    $createdAt: new Date(Date.now() - ageMs).toISOString(),
    $permissions: [`read("user:${owner}")`, `delete("user:${owner}")`],
  };
  store.fileBytes[id] = bytes;
}

function call(body, { user = 'cust1', ip = '1.2.3.4' } = {}) {
  let result;
  const res = { json: (payload, status = 200) => (result = { status, body: payload }) };
  const req = {
    method: 'POST',
    headers: { 'x-appwrite-key': 'dynamic-key', ...(user ? { 'x-appwrite-user-id': user } : {}), 'x-forwarded-for': ip },
    bodyJson: body,
  };
  return handler({ req, res, log: () => {}, error: () => {} }).then(() => result);
}

const base = { printerId: 'printer1', customerName: 'Chidi', copies: 1, colorMode: 'bw', notes: '', acceptedTerms: true };

beforeEach(() => {
  store.users = { printer1: { $id: 'printer1', email: 'p@example.com', status: true, emailVerification: true } };
  store.rows = { [DEFAULTS.PUBLIC_PROFILES_TABLE_ID]: { printer1: { $id: 'printer1', fullName: 'Ada Prints', acceptingJobs: true } } };
  store.files = {};
  store.fileBytes = {};
  process.env.IP_HASH_SALT = 'test-salt';
  globalThis.fetch = vi.fn(async (url) => {
    const id = decodeURIComponent(String(url).split('/files/')[1].split('/')[0]);
    const bytes = store.fileBytes[id];
    return new Response(bytes ?? null, { status: bytes ? 200 : 404 });
  });
});

const jobs = () => Object.values(store.rows[DEFAULTS.JOBS_TABLE_ID] ?? {});

describe('submit-job', () => {
  it('creates jobs readable by the printer and the submitter only, and hands the file to the printer', async () => {
    addFile('file1', 'cust1');
    const r = await call({ ...base, fileIds: ['file1'] });
    expect(r.status).toBe(200);
    expect(r.body.reference).toMatch(/^PR-/);
    const [job] = jobs();
    expect(job.printerId).toBe('printer1');
    expect(job.submitterId).toBe('cust1');
    expect(job.$permissions).toEqual(expect.arrayContaining(['read("user:printer1")', 'update("user:printer1")', 'delete("user:printer1")', 'read("user:cust1")']));
    expect(job.$permissions.some((p) => p.includes('any'))).toBe(false);
    expect(job.ipHash).toMatch(/^[a-f0-9]{32}$/);
    expect(job.ipHash).not.toContain('1.2.3.4');
    expect(store.files.file1.$permissions).toEqual(['read("user:printer1")', 'delete("user:printer1")']);
  });

  it('refuses unauthenticated calls', async () => {
    addFile('file1', 'cust1');
    const r = await call({ ...base, fileIds: ['file1'] }, { user: null });
    expect(r.status).toBe(401);
    expect(jobs()).toHaveLength(0);
  });

  it('refuses to attach a file uploaded by someone else (no file stealing)', async () => {
    addFile('victimFile', 'otherCustomer');
    const r = await call({ ...base, fileIds: ['victimFile'] });
    expect(r.status).toBe(403);
    expect(jobs()).toHaveLength(0);
    expect(store.files.victimFile.$permissions[0]).toContain('otherCustomer');
  });

  it('rejects a file whose content does not match its extension, and deletes it', async () => {
    addFile('fake', 'cust1', { name: 'invoice.pdf', bytes: HTML });
    const r = await call({ ...base, fileIds: ['fake'] });
    expect(r.status).toBe(400);
    expect(store.files.fake).toBeUndefined();
    expect(jobs()).toHaveLength(0);
  });

  it('rejects disallowed file types even if the bucket let them through', async () => {
    addFile('svg', 'cust1', { name: 'logo.svg', bytes: HTML });
    const r = await call({ ...base, fileIds: ['svg'] });
    expect(r.status).toBe(400);
  });

  it('rejects stale uploads', async () => {
    addFile('old', 'cust1', { ageMs: 2 * 60 * 60 * 1000 });
    const r = await call({ ...base, fileIds: ['old'] });
    expect(r.status).toBe(400);
  });

  it('refuses printers who have not verified their email or are paused', async () => {
    addFile('file1', 'cust1');
    store.users.printer1.emailVerification = false;
    expect((await call({ ...base, fileIds: ['file1'] })).status).toBe(403);
    store.users.printer1.emailVerification = true;
    store.rows[DEFAULTS.PUBLIC_PROFILES_TABLE_ID].printer1.acceptingJobs = false;
    expect((await call({ ...base, fileIds: ['file1'] })).status).toBe(403);
  });

  it('returns 404 for unknown printers', async () => {
    addFile('file1', 'cust1');
    expect((await call({ ...base, printerId: 'nobody', fileIds: ['file1'] })).status).toBe(404);
  });

  it('will not submit the same file twice', async () => {
    addFile('file1', 'cust1');
    expect((await call({ ...base, fileIds: ['file1'] })).status).toBe(200);
    // The customer no longer owns the file after hand-over, so a replay is refused.
    const again = await call({ ...base, fileIds: ['file1'] });
    expect(again.status).toBeGreaterThanOrEqual(400);
    expect(jobs()).toHaveLength(1);
  });

  it('rate limits a single session', async () => {
    for (let i = 0; i < 30; i++) {
      store.rows[DEFAULTS.JOBS_TABLE_ID] ??= {};
      store.rows[DEFAULTS.JOBS_TABLE_ID][`old${i}`] = { $id: `old${i}`, submitterId: 'cust1', printerId: 'printer1', $createdAt: new Date().toISOString() };
    }
    addFile('file1', 'cust1');
    const r = await call({ ...base, fileIds: ['file1'] });
    expect(r.status).toBe(429);
  });

  it('validates the request body', async () => {
    const r = await call({ ...base, acceptedTerms: false, fileIds: ['file1'] });
    expect(r.status).toBe(400);
    expect(r.body.details.acceptedTerms).toBeTruthy();
  });
});
