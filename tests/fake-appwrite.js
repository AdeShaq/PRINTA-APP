// Minimal in-memory stand-in for the node-appwrite SDK, enough to exercise the
// Functions' security logic in tests. Not a full emulator.

export const store = { users: {}, rows: {}, files: {}, fileBytes: {}, tokens: [], nextId: 1 };

export function resetStore() {
  store.users = {};
  store.rows = {};
  store.files = {};
  store.fileBytes = {};
  store.tokens = [];
  store.nextId = 1;
}

export class AppwriteException extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}
const notFound = () => new AppwriteException('not found', 404);
const table = (id) => (store.rows[id] ??= {});
const now = () => new Date().toISOString();

function matches(row, q) {
  const value = row[q.a];
  switch (q.m) {
    case 'equal': return Array.isArray(q.v) ? q.v.includes(value) : value === q.v;
    case 'greaterThan': return value > q.v;
    case 'lessThan': return value < q.v;
    case 'isNotNull': return value !== null && value !== undefined;
    default: return true;
  }
}
const FILTERS = ['equal', 'greaterThan', 'lessThan', 'isNotNull'];

export class Client { setEndpoint() { return this; } setProject() { return this; } setKey() { return this; } }

export class Users {
  async get({ userId }) { const u = store.users[userId]; if (!u) throw notFound(); return u; }
  async create({ userId, name, email }) {
    if (store.users[userId]) throw new AppwriteException('exists', 409);
    store.users[userId] = { $id: userId, name, email: email ?? '', phone: '', status: true, labels: [], $createdAt: now() };
    return store.users[userId];
  }
  async updateName({ userId, name }) { store.users[userId].name = name; return store.users[userId]; }
  async updateLabels({ userId, labels }) { store.users[userId].labels = labels; return store.users[userId]; }
  async createToken({ userId }) { const t = { userId, secret: `secret-${store.nextId++}` }; store.tokens.push(t); return t; }
  async delete({ userId }) { if (!store.users[userId]) throw notFound(); delete store.users[userId]; return {}; }
  async deleteSessions() { return {}; }
  async list() { return { total: Object.keys(store.users).length, users: Object.values(store.users) }; }
}

export class TablesDB {
  async getRow({ tableId, rowId }) { const r = table(tableId)[rowId]; if (!r) throw notFound(); return r; }
  async listRows({ tableId, queries = [] }) {
    const filters = queries.filter((q) => FILTERS.includes(q.m));
    const rows = Object.values(table(tableId)).filter((r) => filters.every((q) => matches(r, q)));
    const limit = queries.find((q) => q.m === 'limit')?.v ?? 25;
    const cursor = queries.find((q) => q.m === 'cursor')?.v;
    const start = cursor ? rows.findIndex((r) => r.$id === cursor) + 1 : 0;
    return { total: rows.length, rows: rows.slice(start, start + limit) };
  }
  async createRow({ tableId, rowId, data, permissions = [] }) {
    if (table(tableId)[rowId]) throw new AppwriteException('exists', 409);
    const row = { ...data, $id: rowId, $createdAt: now(), $updatedAt: now(), $permissions: permissions };
    table(tableId)[rowId] = row;
    return row;
  }
  async updateRow({ tableId, rowId, data = {}, permissions }) {
    const row = table(tableId)[rowId];
    if (!row) throw notFound();
    Object.assign(row, data, { $updatedAt: now() });
    if (permissions) row.$permissions = permissions;
    return row;
  }
  async upsertRow({ tableId, rowId, data = {}, permissions }) {
    const existing = table(tableId)[rowId];
    if (existing) return this.updateRow({ tableId, rowId, data, permissions });
    return this.createRow({ tableId, rowId, data, permissions });
  }
  async deleteRow({ tableId, rowId }) { if (!table(tableId)[rowId]) throw notFound(); delete table(tableId)[rowId]; return {}; }
}

export class Storage {
  async getFile({ fileId }) { const f = store.files[fileId]; if (!f) throw notFound(); return f; }
  async updateFile({ fileId, name, permissions }) {
    const f = store.files[fileId];
    if (!f) throw notFound();
    if (name) f.name = name;
    if (permissions) f.$permissions = permissions;
    return f;
  }
  async deleteFile({ fileId }) { if (!store.files[fileId]) throw notFound(); delete store.files[fileId]; return {}; }
  async listFiles({ queries = [] } = {}) {
    const files = Object.values(store.files).filter((f) => queries.filter((x) => FILTERS.includes(x.m)).every((x) => matches(f, x)));
    return { total: files.length, files };
  }
}

const q = (m) => (a, v) => ({ m, a, v });
export const Query = {
  equal: q('equal'), greaterThan: q('greaterThan'), lessThan: q('lessThan'),
  isNotNull: (a) => ({ m: 'isNotNull', a }),
  limit: (v) => ({ m: 'limit', v }), offset: (v) => ({ m: 'offset', v }), cursorAfter: (v) => ({ m: 'cursor', v }),
  select: (v) => ({ m: 'select', v }), orderAsc: (a) => ({ m: 'order', a }), orderDesc: (a) => ({ m: 'order', a }),
};
export const Permission = { read: (r) => `read("${r}")`, update: (r) => `update("${r}")`, delete: (r) => `delete("${r}")` };
export const Role = { user: (id) => `user:${id}`, any: () => 'any', users: () => 'users' };
export const ID = { unique: () => `row${store.nextId++}` };

/** Serve stored file bytes to the Functions' raw download fetch. */
export function installFetch(vi) {
  globalThis.fetch = vi.fn(async (url) => {
    const id = decodeURIComponent(String(url).split('/files/')[1].split('/')[0]);
    const bytes = store.fileBytes[id];
    return new Response(bytes ?? null, { status: bytes ? 200 : 404 });
  });
}
