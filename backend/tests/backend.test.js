import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

// Test-only environment must be set before loading env/app modules.
process.env.NODE_ENV = 'development';
process.env.JWT_SECRET = 'test-suite-secret-never-used-in-production-1234567890';
process.env.JWT_EXPIRES_IN = '1h';
process.env.BCRYPT_SALT_ROUNDS = '10';
process.env.CORS_ORIGIN = 'http://localhost:5173/';
process.env.COOKIE_SAME_SITE = 'lax';
process.env.COOKIE_SECURE = 'false';
process.env.AUTH_RATE_LIMIT_MAX = '10';
process.env.RATE_LIMIT_MAX_REQUESTS = '200';
process.env.RATE_LIMIT_WINDOW_MS = '60000';

const { default: app } = await import('../src/app.js');
const {
  User,
  University,
  College,
  Course,
  Program,
  Fee,
  Admission,
  Placement,
  Review,
  Shortlist,
  Comparison,
  Enquiry,
  Source,
  AuditLog,
} = await import('../src/models/index.js');
const { hashPassword } = await import('../src/utils/password.js');
const { signAuthToken } = await import('../src/utils/jwt.js');

const oid = () => new mongoose.Types.ObjectId();
const eqId = (a, b) => a && b && a.toString() === b.toString();

const matches = (doc, filter = {}) => {
  for (const [k, cond] of Object.entries(filter)) {
    if (k === '$or') {
      if (!cond.some((sub) => matches(doc, sub))) return false;
      continue;
    }
    if (k === 'recognition.sourceId') {
      if (!Array.isArray(doc.recognition) || !doc.recognition.some((r) => eqId(r.sourceId, cond))) return false;
      continue;
    }
    const val = doc[k];
    if (Array.isArray(val) && !(cond instanceof RegExp)) {
      if (!val.some((x) => eqId(x, cond) || x === cond)) return false;
    } else if (cond === null) {
      if (val !== null && val !== undefined) return false;
    } else if (cond instanceof RegExp) {
      if (!val || !cond.test(String(val))) return false;
    } else if (cond && typeof cond === 'object' && '$in' in cond) {
      const list = cond.$in.map(String);
      if (!val || !list.includes(val.toString())) return false;
    } else if (val instanceof mongoose.Types.ObjectId || cond instanceof mongoose.Types.ObjectId) {
      if (!eqId(val, cond)) return false;
    } else if (typeof cond === 'string' && /^[a-f0-9]{24}$/i.test(cond) && val) {
      if (!eqId(val, cond)) return false;
    } else if (val !== cond) {
      return false;
    }
  }
  return true;
};

let store;
let adminId;
let student1Id;
let student2Id;
let server;
let BASE;

const makeChain = (rows, single = false) => {
  const populates = [];
  const resolve = () => {
    let out = rows.map((r) => ({ ...r }));
    const tables = {
      universityId: store.universities,
      collegeId: store.colleges,
      courseId: store.courses,
      programId: store.programs,
    };
    for (const pop of populates) {
      const opts = typeof pop === 'string' ? { path: pop } : pop;
      const tbl = tables[opts.path];
      if (!tbl) continue;
      out = out.map((item) => {
        const refId = item[opts.path];
        if (!refId) return { ...item, [opts.path]: null };
        const found = tbl.find((t) => eqId(t._id, refId));
        if (!found || (opts.match && !matches(found, opts.match))) {
          return { ...item, [opts.path]: null };
        }
        return { ...item, [opts.path]: { ...found } };
      });
    }
    return single ? out[0] || null : out;
  };
  const chain = {
    select() { return chain; },
    populate(p) { populates.push(p); return chain; },
    sort() { return chain; },
    skip() { return chain; },
    limit() { return chain; },
    lean() { return Promise.resolve(resolve()); },
    then(ok, err) { return Promise.resolve(resolve()).then(ok, err); },
  };
  return chain;
};

const bindModel = (Model, key) => {
  Model.find = (f = {}) => makeChain(store[key].filter((r) => matches(r, f)), false);
  Model.findOne = (f = {}) => makeChain(store[key].filter((r) => matches(r, f)), true);
  Model.findById = (id) => makeChain(store[key].filter((r) => eqId(r._id, id)), true);
  Model.countDocuments = async (f = {}) => store[key].filter((r) => matches(r, f)).length;
  Model.exists = async (f = {}) => {
    const found = store[key].find((r) => matches(r, f));
    return found ? { _id: found._id } : null;
  };
  Model.distinct = async (field, f = {}) => {
    const seen = new Map();
    for (const r of store[key].filter((x) => matches(x, f))) {
      if (r[field]) seen.set(r[field].toString(), r[field]);
    }
    return [...seen.values()];
  };
  Model.create = async (doc) => {
    const now = new Date();
    const row = {
      _id: oid(),
      ...doc,
      createdAt: now,
      updatedAt: now,
      async save() {
        Object.assign(row, this);
        return this;
      },
      toObject() {
        const { save, toObject, ...plain } = this;
        return plain;
      },
    };
    store[key].push(row);
    return row;
  };
  Model.findByIdAndUpdate = (id, update) => {
    const row = store[key].find((r) => eqId(r._id, id));
    if (!row) return makeChain([], true);
    Object.assign(row, update.$set, { updatedAt: new Date() });
    return makeChain([row], true);
  };
  Model.findByIdAndDelete = (id) => {
    const idx = store[key].findIndex((r) => eqId(r._id, id));
    if (idx === -1) return makeChain([], true);
    return makeChain([store[key].splice(idx, 1)[0]], true);
  };
  Model.findOneAndDelete = (filter) => {
    const idx = store[key].findIndex((r) => matches(r, filter));
    if (idx === -1) return makeChain([], true);
    return makeChain([store[key].splice(idx, 1)[0]], true);
  };
  Model.aggregate = async () => [];
};

const makeAuth = (userId, role, csrf) => ({
  cookie: `lcf_auth=${signAuthToken({ userId, role })}; lcf_csrf=${csrf}`,
  csrf,
});

const api = (method, path, { auth, body, csrf = true, origin } = {}) => {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (origin) headers.Origin = origin;
  if (auth) {
    headers.Cookie = auth.cookie;
    if (csrf && method !== 'GET') headers['X-CSRF-Token'] = auth.csrf;
  }
  return fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
};

before(async () => {
  adminId = oid();
  student1Id = oid();
  student2Id = oid();

  const hashedAdmin = await hashPassword('AdminPass12345');
  const hashedStudent = await hashPassword('StudentPass123');

  store = {
    users: [
      { _id: adminId, name: 'Admin', email: 'admin@test.com', password: hashedAdmin, role: 'admin', isActive: true, createdAt: new Date(), updatedAt: new Date() },
      { _id: student1Id, name: 'Student One', email: 's1@test.com', password: hashedStudent, role: 'student', isActive: true, createdAt: new Date(), updatedAt: new Date() },
      { _id: student2Id, name: 'Student Two', email: 's2@test.com', password: hashedStudent, role: 'student', isActive: true, createdAt: new Date(), updatedAt: new Date() },
    ],
    universities: [],
    colleges: [],
    courses: [],
    programs: [],
    fees: [],
    admissions: [],
    placements: [],
    reviews: [],
    shortlists: [],
    comparisons: [],
    enquiries: [],
    sources: [],
    auditLogs: [],
  };

  // Override save on seeded users
  for (const u of store.users) {
    u.save = async function save() {
      return this;
    };
  }

  bindModel(User, 'users');
  bindModel(University, 'universities');
  bindModel(College, 'colleges');
  bindModel(Course, 'courses');
  bindModel(Program, 'programs');
  bindModel(Fee, 'fees');
  bindModel(Admission, 'admissions');
  bindModel(Placement, 'placements');
  bindModel(Review, 'reviews');
  bindModel(Shortlist, 'shortlists');
  bindModel(Comparison, 'comparisons');
  bindModel(Enquiry, 'enquiries');
  bindModel(Source, 'sources');
  bindModel(AuditLog, 'auditLogs');

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  BASE = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

beforeEach(() => {
  store.universities.length = 0;
  store.colleges.length = 0;
  store.courses.length = 0;
  store.programs.length = 0;
  store.fees.length = 0;
  store.admissions.length = 0;
  store.placements.length = 0;
  store.shortlists.length = 0;
  store.comparisons.length = 0;
  store.sources.length = 0;
  store.auditLogs.length = 0;
});

describe('System, Security Headers & CORS', () => {
  it('returns healthy status with Helmet headers and no x-powered-by', async () => {
    const res = await api('GET', '/health');
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.status, 'ok');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-powered-by'), null);
  });

  it('normalizes trailing slash in CORS_ORIGIN and blocks disallowed origins', async () => {
    const ok = await api('GET', '/health', { origin: 'http://localhost:5173' });
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('access-control-allow-origin'), 'http://localhost:5173');

    const bad = await api('GET', '/health', { origin: 'http://malicious.example.com' });
    assert.equal(bad.status, 403);
    assert.equal((await bad.json()).error.code, 'CORS_NOT_ALLOWED');
  });

  it('returns 404 for unknown routes and 400 for malformed JSON', async () => {
    const nf = await api('GET', '/does-not-exist');
    assert.equal(nf.status, 404);
    assert.equal((await nf.json()).error.code, 'NOT_FOUND');

    const badJson = await api('POST', '/auth/login', { body: '{broken' });
    assert.equal(badJson.status, 400);
    assert.equal((await badJson.json()).error.code, 'INVALID_JSON');
  });

  it('returns 413 for oversized payloads exceeding 1mb', async () => {
    const huge = JSON.stringify({ email: 'a@b.com', password: 'x'.repeat(1_100_000) });
    const res = await api('POST', '/auth/login', { body: huge });
    assert.equal(res.status, 413);
    assert.equal((await res.json()).error.code, 'PAYLOAD_TOO_LARGE');
  });
});

describe('Schema Integrity & Models', () => {
  it('registers all 14 models with expected collection names and password stripping', () => {
    const pairs = [
      [User, 'users'],
      [University, 'universities'],
      [College, 'colleges'],
      [Course, 'courses'],
      [Program, 'programs'],
      [Fee, 'fees'],
      [Admission, 'admissions'],
      [Placement, 'placements'],
      [Review, 'reviews'],
      [Shortlist, 'shortlists'],
      [Comparison, 'comparisons'],
      [Enquiry, 'enquiries'],
      [Source, 'sources'],
      [AuditLog, 'auditLogs'],
    ];
    for (const [Model, name] of pairs) {
      assert.equal(Model.collection.name, name);
    }
    const u = new User({ name: 'Test User', email: 'test@example.com', password: 'Password123' });
    assert.equal(u.toJSON().password, undefined);
    assert.equal(User.schema.path('password').options.select, false);
  });
});

describe('Authentication, Cookies & CSRF', () => {
  it('blocks role escalation on registration and sets HttpOnly cookie', async () => {
    const res = await api('POST', '/auth/register', {
      body: { name: 'New Student', email: 'new@example.com', password: 'Password123', role: 'admin' },
    });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.data.user.role, 'student');
    assert.equal(body.data.user.password, undefined);
    assert.equal(body.data.token, undefined);
    const cookies = res.headers.getSetCookie().join('; ');
    assert.match(cookies, /lcf_auth=.*HttpOnly/i);
    assert.match(cookies, /lcf_csrf=/i);
  });

  it('rejects missing cookie, expired JWT, and missing CSRF token on mutations', async () => {
    assert.equal((await api('GET', '/auth/me')).status, 401);

    const expired = jwt.sign(
      { sub: student1Id.toString(), role: 'student' },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '-1s', issuer: 'lucknow-college-finder-api', audience: 'lucknow-college-finder-web' }
    );
    const expRes = await fetch(`${BASE}/auth/me`, { headers: { Cookie: `lcf_auth=${expired}` } });
    assert.equal(expRes.status, 401);
    assert.equal((await expRes.json()).error.code, 'TOKEN_EXPIRED');

    const s1 = makeAuth(student1Id, 'student', 'csrf-1234567890');
    const noCsrf = await api('PATCH', '/auth/profile', { auth: s1, csrf: false, body: { name: 'Updated' } });
    assert.equal(noCsrf.status, 403);
    assert.equal((await noCsrf.json()).error.code, 'CSRF_TOKEN_INVALID');
  });
});

describe('Visibility, Student Isolation & Admin RBAC', () => {
  it('hides draft institutions publicly, isolates student data, and protects admin routes', async () => {
    const admin = makeAuth(adminId, 'admin', 'admin-csrf-0001');
    const s1 = makeAuth(student1Id, 'student', 's1-csrf-00001');
    const s2 = makeAuth(student2Id, 'student', 's2-csrf-00002');

    // Admin creates draft college
    const createRes = await api('POST', '/admin/colleges', {
      auth: admin,
      body: { name: 'Draft Test College', ownership: 'private' },
    });
    assert.equal(createRes.status, 201);
    const colId = (await createRes.json()).data.id;

    // Hidden from public API
    assert.equal((await api('GET', '/colleges/draft-test-college')).status, 404);
    assert.equal((await api('GET', '/colleges')).status, 200);
    assert.equal((await (await api('GET', '/colleges')).json()).meta.total, 0);

    // Invalid ID on program details
    assert.equal((await api('GET', '/programs/bad-id')).status, 400);

    // Non-admin blocked from admin endpoints
    for (const p of ['/admin/colleges', '/admin/universities', '/admin/courses', '/admin/programs', '/admin/fees', '/admin/admissions', '/admin/placements', '/admin/reviews', '/admin/enquiries', '/admin/sources', '/admin/audit-logs']) {
      assert.equal((await api('GET', p)).status, 401);
      assert.equal((await api('GET', p, { auth: s1 })).status, 403);
    }

    // Publish college -> now visible publicly & student can shortlist / compare
    assert.equal((await api('PATCH', `/admin/colleges/${colId}/status`, { auth: admin, body: { status: 'published' } })).status, 200);
    assert.equal((await api('GET', '/colleges/draft-test-college')).status, 200);

    // Student 1 shortlist + duplicate check + Student 2 isolation
    assert.equal((await api('POST', '/users/me/shortlist', { auth: s1, body: { collegeId: colId } })).status, 201);
    assert.equal((await api('POST', '/users/me/shortlist', { auth: s1, body: { collegeId: colId } })).status, 409);
    assert.equal((await (await api('GET', '/users/me/shortlist', { auth: s2 })).json()).data.length, 0);
    assert.equal((await api('GET', '/users/me/shortlist', { auth: admin })).status, 403);

    // Student 1 comparison + >4 limit + Student 2 forbidden
    assert.equal((await api('POST', '/comparisons', { auth: s1, body: { collegeIds: [oid(), oid(), oid(), oid(), oid()].map(String) } })).status, 400);
    const compRes = await api('POST', '/comparisons', { auth: s1, body: { collegeIds: [colId] } });
    assert.equal(compRes.status, 201);
    const compId = (await compRes.json()).data.id;
    assert.equal((await api('GET', `/comparisons/${compId}`, { auth: s2 })).status, 403);
    assert.equal((await api('DELETE', `/comparisons/${compId}`, { auth: s2 })).status, 403);

    // Safe delete blocked while referenced by shortlist/comparison
    assert.equal((await api('DELETE', `/admin/colleges/${colId}`, { auth: admin })).status, 409);

    // Audit log recorded & read-only
    assert.ok(store.auditLogs.length >= 2);
    assert.equal((await api('POST', '/admin/audit-logs', { auth: admin, body: {} })).status, 404);
  });
});

describe('Auth Rate Limiting', () => {
  it('throttles repeated login attempts with 429 RATE_LIMITED', async () => {
    let saw429 = false;
    for (let i = 0; i < 15; i++) {
      const res = await api('POST', '/auth/login', {
        body: { email: 'nonexistent@example.com', password: 'WrongPassword123' },
      });
      if (res.status === 429) {
        const body = await res.json();
        assert.equal(body.error.code, 'RATE_LIMITED');
        saw429 = true;
        break;
      }
    }
    assert.equal(saw429, true);
    // /health must remain unaffected by baseline rate limiter
    assert.equal((await api('GET', '/health')).status, 200);
  });
});
