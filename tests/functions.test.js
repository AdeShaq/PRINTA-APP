// Security tests for the Appwrite Functions, run against an in-memory fake SDK.
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('node-appwrite', async () => await import('./fake-appwrite.js'));

const { store, resetStore, installFetch } = await import('./fake-appwrite.js');
const { default: api } = await import('../functions/api/src/main.js');
const { _codeHashForTests: codeHash } = await import('../functions/api/src/admin.js');
// Each scope is reached through the single routed entry point, as in production.
const scoped = (scope) => (ctx) => { ctx.req.bodyText = JSON.stringify({ ...JSON.parse(ctx.req.bodyText || '{}'), scope }); return api(ctx); };
const customerApi = scoped('customer');
const printerApi = scoped('printer');
const adminApi = scoped('admin');
const { default: cleanup } = await import('../functions/cleanup/src/main.js');
const { DEFAULTS } = await import('../shared/config.js');

const T = {
  printers: DEFAULTS.PRINTERS_TABLE_ID, pub: DEFAULTS.PUBLIC_PROFILES_TABLE_ID, jobs: DEFAULTS.JOBS_TABLE_ID,
  receipts: DEFAULTS.RECEIPTS_TABLE_ID, logs: DEFAULTS.ADMIN_LOGS_TABLE_ID, codes: DEFAULTS.ADMIN_ACCESS_CODES_TABLE_ID,
};

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, ...new Array(40).fill(0x20)]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(40).fill(0x20)]);
const HTML = new TextEncoder().encode('<html><body><script>steal()</script></body></html>');

function addFile(id, owner, { name = 'cv.pdf', bytes = PDF, size = 1000, ageMs = 0 } = {}) {
  store.files[id] = {
    $id: id, name, sizeOriginal: size, mimeType: 'application/pdf', chunksTotal: 1, chunksUploaded: 1,
    $createdAt: new Date(Date.now() - ageMs).toISOString(),
    $permissions: [`read("user:${owner}")`, `delete("user:${owner}")`],
  };
  store.fileBytes[id] = bytes;
}

async function call(handler, body, { user = null, ip = '1.2.3.4' } = {}) {
  let result;
  const res = { json: (payload, status = 200) => (result = { status, body: payload }) };
  const req = {
    method: 'POST',
    headers: { 'x-appwrite-key': 'dynamic-key', ...(user ? { 'x-appwrite-user-id': user } : {}), 'x-forwarded-for': ip },
    // Like the Appwrite runtime: raw text, plus a bodyJson getter that throws on an empty body.
    bodyText: body === undefined ? '' : JSON.stringify(body),
    get bodyJson() { return JSON.parse(this.bodyText); },
  };
  await handler({ req, res, log: () => {}, error: () => {} });
  return result;
}

const rows = (t) => Object.values(store.rows[t] ?? {});

beforeEach(() => {
  resetStore();
  installFetch(vi);
  process.env.IP_HASH_SALT = 'test-salt';
  process.env.ADMIN_CODE_PEPPER = 'test-pepper';
  store.users.printer1 = { $id: 'printer1', email: 'p@example.com', name: 'Ada Prints', status: true, labels: [] };
  store.users.cust1 = { $id: 'cust1', email: '', name: '', status: true, labels: [] };
  store.rows[T.pub] = { printer1: { $id: 'printer1', fullName: 'Ada Prints', status: 'verified' } };
  store.rows[T.printers] = {
    printer1: {
      $id: 'printer1', uid: 'printer1', email: 'p@example.com', fullName: 'Ada Prints', phoneNumber: '+2348031234567',
      businessAddress: '12 Allen Ave', bankName: 'OPay', accountNumber: '0123456789', hasSeenTour: true,
      printerCode: 'PRNTA-INTER1', status: 'verified', termsAcceptedAt: '2026-01-01T00:00:00.000Z',
    },
  };
});

describe('customer submitJob', () => {
  const job = { action: 'submitJob', printerId: 'printer1', customerName: 'Chidi', jobType: 'On-Site', acceptedTerms: true };

  it('creates a job only the printer and the customer can read, and hands the file to the printer', async () => {
    addFile('file1', 'cust1');
    const r = await call(customerApi, { ...job, fileIds: ['file1'] }, { user: 'cust1' });
    expect(r.status).toBe(200);
    const [created] = rows(T.jobs);
    expect(created.customerId).toBe('cust1');
    expect(created.$permissions).toEqual(expect.arrayContaining(['read("user:printer1")', 'update("user:printer1")', 'read("user:cust1")']));
    expect(created.$permissions.some((p) => p.includes('any'))).toBe(false);
    expect(created.ipHash).toMatch(/^[a-f0-9]{32}$/);
    expect(store.files.file1.$permissions).toEqual(['read("user:printer1")', 'delete("user:printer1")']);
  });

  it('refuses calls without a session', async () => {
    addFile('file1', 'cust1');
    expect((await call(customerApi, { ...job, fileIds: ['file1'] })).status).toBe(401);
  });

  it('requires consent', async () => {
    addFile('file1', 'cust1');
    expect((await call(customerApi, { ...job, acceptedTerms: false, fileIds: ['file1'] }, { user: 'cust1' })).status).toBe(400);
  });

  it('refuses a file uploaded by someone else', async () => {
    addFile('victim', 'otherCustomer');
    const r = await call(customerApi, { ...job, fileIds: ['victim'] }, { user: 'cust1' });
    expect(r.status).toBe(403);
    expect(rows(T.jobs)).toHaveLength(0);
  });

  it('rejects and deletes a disguised file', async () => {
    addFile('fake', 'cust1', { name: 'invoice.pdf', bytes: HTML });
    expect((await call(customerApi, { ...job, fileIds: ['fake'] }, { user: 'cust1' })).status).toBe(400);
    expect(store.files.fake).toBeUndefined();
  });

  it('refuses suspended printers and unknown printers', async () => {
    addFile('file1', 'cust1');
    store.rows[T.pub].printer1.status = 'suspended';
    expect((await call(customerApi, { ...job, fileIds: ['file1'] }, { user: 'cust1' })).status).toBe(403);
    expect((await call(customerApi, { ...job, printerId: 'nobody', fileIds: ['file1'] }, { user: 'cust1' })).status).toBe(404);
  });

  it('rate limits a single session', async () => {
    store.rows[T.jobs] = {};
    for (let i = 0; i < 30; i++) store.rows[T.jobs][`j${i}`] = { $id: `j${i}`, customerId: 'cust1', printerId: 'printer1', $createdAt: new Date().toISOString() };
    addFile('file1', 'cust1');
    expect((await call(customerApi, { ...job, fileIds: ['file1'] }, { user: 'cust1' })).status).toBe(429);
  });
});

describe('customer verification and receipts', () => {
  beforeEach(() => {
    store.rows[T.jobs] = { job1: { $id: 'job1', printerId: 'printer1', customerId: 'cust1', customerName: 'Chidi' } };
  });

  it('attaches a photo and issues a server-generated pickup code', async () => {
    addFile('photo1', 'cust1', { name: 'me.jpg', bytes: JPEG });
    const r = await call(customerApi, { action: 'submitVerification', jobIds: ['job1'], photoId: 'photo1' }, { user: 'cust1' });
    expect(r.status).toBe(200);
    expect(r.body.code).toMatch(/^[2-9A-Z]{6}$/);
    expect(store.rows[T.jobs].job1.verificationCode).toBe(r.body.code);
    expect(store.files.photo1.$permissions).toContain('read("user:printer1")');
  });

  it("cannot attach a photo to someone else's job", async () => {
    addFile('photo1', 'mallory', { name: 'me.jpg', bytes: JPEG });
    store.users.mallory = { $id: 'mallory', email: '', status: true, labels: [] };
    const r = await call(customerApi, { action: 'submitVerification', jobIds: ['job1'], photoId: 'photo1' }, { user: 'mallory' });
    expect(r.status).toBe(403);
  });

  it('only the customer a payment request is addressed to can upload a receipt', async () => {
    store.rows[T.receipts] = { rec1: { $id: 'rec1', printerId: 'printer1', customerId: 'cust1', status: 'requested' } };
    addFile('img1', 'mallory', { name: 'r.jpg', bytes: JPEG });
    expect((await call(customerApi, { action: 'uploadReceipt', receiptId: 'rec1', fileId: 'img1' }, { user: 'mallory' })).status).toBe(404);
    addFile('img2', 'cust1', { name: 'r.jpg', bytes: JPEG });
    const ok = await call(customerApi, { action: 'uploadReceipt', receiptId: 'rec1', fileId: 'img2' }, { user: 'cust1' });
    expect(ok.status).toBe(200);
    expect(store.rows[T.receipts].rec1.status).toBe('uploaded');
  });
});

describe('printer scope', () => {
  const profile = { fullName: 'Ada Prints', phoneNumber: '0803 123 4567', businessAddress: '12 Allen Ave, Ikeja', bankName: 'OPay', accountNumber: '0123456789' };

  it('a printer cannot change their own status or code', async () => {
    const r = await call(printerApi, { action: 'saveProfile', profile: { ...profile, status: 'verified', printerCode: 'PRNTA-HACKED' } }, { user: 'printer1' });
    expect(r.status).toBe(200);
    store.rows[T.printers].printer1.status = 'suspended';
    await call(printerApi, { action: 'saveProfile', profile: { ...profile, status: 'verified' } }, { user: 'printer1' });
    expect(store.rows[T.printers].printer1.status).toBe('suspended');
    expect(store.rows[T.printers].printer1.printerCode).toBe('PRNTA-INTER1');
    expect(store.rows[T.pub].printer1.$permissions).toEqual(['read("any")']);
    expect(store.rows[T.printers].printer1.$permissions).toEqual(['read("user:printer1")']);
  });

  it('new profiles need consent and get a server-generated code', async () => {
    store.users.newp = { $id: 'newp000abc123', email: 'n@example.com', status: true, labels: [] };
    store.users.newp000abc123 = store.users.newp;
    expect((await call(printerApi, { action: 'saveProfile', profile }, { user: 'newp000abc123' })).status).toBe(400);
    const r = await call(printerApi, { action: 'saveProfile', profile, acceptTerms: true }, { user: 'newp000abc123' });
    expect(r.status).toBe(200);
    expect(r.body.profile.printerCode).toBe('PRNTA-ABC123');
  });

  it('customers (anonymous sessions) cannot use printer actions', async () => {
    expect((await call(printerApi, { action: 'saveProfile', profile }, { user: 'cust1' })).status).toBe(403);
  });

  it("can only request payment for the printer's own jobs", async () => {
    store.rows[T.jobs] = { job1: { $id: 'job1', printerId: 'someoneElse', customerId: 'cust1', customerName: 'Chidi' } };
    expect((await call(printerApi, { action: 'requestPayment', jobId: 'job1', amount: 500 }, { user: 'printer1' })).status).toBe(404);
    store.rows[T.jobs].job1.printerId = 'printer1';
    const r = await call(printerApi, { action: 'requestPayment', jobId: 'job1', amount: 500 }, { user: 'printer1' });
    expect(r.status).toBe(200);
    const [receipt] = rows(T.receipts);
    expect(receipt.$permissions).toContain('read("user:cust1")');
    expect(receipt.amount).toBe(500);
  });
});

describe('admin scope', () => {
  beforeEach(() => {
    store.rows[T.codes] = {
      code1: { $id: 'code1', assigneeName: 'Tolu', role: 'viewer', permissions: '["dashboard"]', isActive: true, code: '****56', codeHash: codeHash('123456') },
    };
  });

  it('staff log in with name + code and get a session token', async () => {
    const r = await call(adminApi, { action: 'login', name: 'tolu', code: '123456' });
    expect(r.status).toBe(200);
    expect(r.body.userId).toBe('adm_code1');
    expect(store.users.adm_code1.labels).toEqual(['admin']);
  });

  it('wrong codes fail and are rate limited', async () => {
    for (let i = 0; i < 5; i++) expect((await call(adminApi, { action: 'login', name: 'Tolu', code: '000000' })).status).toBe(401);
    expect((await call(adminApi, { action: 'login', name: 'Tolu', code: '123456' })).status).toBe(429);
  });

  it('the old hard-coded master credentials no longer work', async () => {
    expect((await call(adminApi, { action: 'login', name: 'Xeno04063121', code: '31210406' })).status).toBe(401);
  });

  it('non-admins cannot call admin actions; staff are limited to their permissions', async () => {
    expect((await call(adminApi, { action: 'stats' }, { user: 'printer1' })).status).toBe(401);
    expect((await call(adminApi, { action: 'stats' })).status).toBe(401);
    await call(adminApi, { action: 'login', name: 'Tolu', code: '123456' });
    expect((await call(adminApi, { action: 'stats' }, { user: 'adm_code1' })).status).toBe(200);
    expect((await call(adminApi, { action: 'setPrinterStatus', printerId: 'printer1', statusAction: 'suspend' }, { user: 'adm_code1' })).status).toBe(403);
    expect((await call(adminApi, { action: 'listAccessCodes' }, { user: 'adm_code1' })).status).toBe(403);
  });

  it('a deactivated code loses access immediately', async () => {
    await call(adminApi, { action: 'login', name: 'Tolu', code: '123456' });
    store.rows[T.codes].code1.isActive = false;
    expect((await call(adminApi, { action: 'stats' }, { user: 'adm_code1' })).status).toBe(401);
  });

  it('the master admin can manage codes; new codes are stored only as a hash', async () => {
    store.users.boss = { $id: 'boss', email: 'boss@example.com', name: 'Boss', status: true, labels: ['admin', 'master'] };
    const r = await call(adminApi, { action: 'createAccessCode', assigneeName: 'Bola', role: 'support', permissions: ['vendors'] }, { user: 'boss' });
    expect(r.status).toBe(200);
    expect(r.body.code).toMatch(/^\d{6}$/);
    const stored = rows(T.codes).find((c) => c.assigneeName === 'Bola');
    expect(stored.code).not.toContain(r.body.code);
    expect(stored.codeHash).toBe(codeHash(r.body.code));
    const list = await call(adminApi, { action: 'listAccessCodes' }, { user: 'boss' });
    expect(JSON.stringify(list.body)).not.toContain('codeHash');
  });

  it('suspending a printer updates the public profile and is audit-logged by the server', async () => {
    store.users.boss = { $id: 'boss', email: 'boss@example.com', name: 'Boss', status: true, labels: ['admin', 'master'] };
    const r = await call(adminApi, { action: 'setPrinterStatus', printerId: 'printer1', statusAction: 'suspend' }, { user: 'boss' });
    expect(r.status).toBe(200);
    expect(store.rows[T.pub].printer1.status).toBe('suspended');
    expect(rows(T.logs).some((l) => l.actionType === 'SUSPEND_PRINTER' && l.adminName === 'Boss')).toBe(true);
  });
});

describe('api routing', () => {
  it('rejects requests without a known scope', async () => {
    expect((await call(api, { action: 'stats' })).status).toBe(400);
    expect((await call(api, { scope: '__proto__', action: 'stats' })).status).toBe(400);
  });
});

describe('cleanup', () => {
  it('refuses runs by app users but allows the console', async () => {
    expect((await call(cleanup, {}, { user: 'cust1' })).status).toBe(403);
    expect((await call(cleanup, {}, { user: 'consoleAccountId' })).status).toBe(200);
  });

  it('runs on a schedule, which sends an empty body', async () => {
    const r = await call(cleanup, undefined);
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe(true);
  });

  it('deletes old unreferenced files but keeps files in use', async () => {
    addFile('orphan', 'cust1', { ageMs: 3 * 60 * 60 * 1000 });
    addFile('fresh', 'cust1');
    addFile('inuse', 'cust1', { ageMs: 3 * 60 * 60 * 1000 });
    store.rows[T.receipts] = { r1: { $id: 'r1', fileId: 'inuse', printerId: 'printer1', customerId: 'cust1' } };
    expect((await call(cleanup, undefined)).status).toBe(200);
    expect(store.files.orphan).toBeUndefined();
    expect(store.files.fresh).toBeDefined();
    expect(store.files.inuse).toBeDefined();
  });

  it('migrates legacy printers to private + public rows', async () => {
    store.rows[T.printers] = {
      randomId: { $id: 'randomId', uid: 'abcdef123456', email: 'x@example.com', fullName: 'X Prints', phoneNumber: '0801', businessAddress: 'Lagos', bankName: 'OPay', accountNumber: '0123456789', hasSeenTour: false, printerCode: 'PRNTA-123456', status: null },
    };
    store.rows[T.codes] = { c1: { $id: 'c1', code: '654321', assigneeName: 'A', role: 'viewer', permissions: '[]', isActive: true } };
    const r = await call(cleanup, { mode: 'migrate' });
    expect(r.status).toBe(200);
    expect(store.rows[T.printers].randomId).toBeUndefined();
    expect(store.rows[T.printers].abcdef123456.$permissions).toEqual(['read("user:abcdef123456")']);
    expect(store.rows[T.pub].abcdef123456.accountNumber).toBe('0123456789');
    expect(store.rows[T.codes].c1.code).toBe('****21');
    expect(store.rows[T.codes].c1.codeHash).toBe(codeHash('654321'));
  });
});
