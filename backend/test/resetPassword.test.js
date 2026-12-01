// tests the whole forgot password flow (request a code -> reset with it) without
// a real db or email server. we swap in a fake User model and a fake email
// sender before loading the controller, so `npm test` still needs nothing installed
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

// --- fake modules ------------------------------------------------------------
const sentEmails = [];
let users = [];

// mimics the bits of a mongoose query we use: findOne(...).select(...) then await
function query(result) {
  return { select() { return this; }, then: (ok, fail) => Promise.resolve(result).then(ok, fail) };
}

const FakeUser = {
  findOne(filter) {
    return query(users.find((u) => u.email === filter.email) || null);
  }
};

function makeUser(email) {
  return {
    _id: `id-${email}`,
    email,
    firstName: 'Test',
    password: 'old-hash',
    resetPasswordToken: null,
    resetPasswordExpires: null,
    resetPasswordAttempts: 0,
    saves: 0,
    async save() { this.saves += 1; }
  };
}

function fake(relPath, exports) {
  const full = require.resolve(path.join(__dirname, '..', relPath));
  require.cache[full] = { id: full, filename: full, loaded: true, exports };
}

fake('models/index.js', { User: FakeUser, Student: {}, Behavior: {} });
fake('middleware/auth.js', { createToken: () => 'fake-jwt' });
fake('utils/email.js', {
  sendPasswordResetEmail: async (user, code) => { sentEmails.push({ to: user.email, code }); },
  sendVerificationEmail: async () => {},
  apiBaseFrom: () => 'http://localhost'
});

const auth = require('../controllers/authController');
const { MAX_RESET_ATTEMPTS } = require('../utils/tokens');

// tiny stand-in for express's res object
function call(handler, body) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      json(data) { resolve({ status: this.statusCode, body: data }); return this; }
    };
    handler({ body, query: {} }, res, reject);
  });
}

beforeEach(() => {
  users = [makeUser('mia@example.com')];
  sentEmails.length = 0;
});

// --- tests -------------------------------------------------------------------
test('forgot-password emails a 6 digit code and only stores its hash', async () => {
  const r = await call(auth.forgotPassword, { email: 'MIA@example.com ' });
  assert.equal(r.status, 200);
  assert.equal(sentEmails.length, 1);
  assert.match(sentEmails[0].code, /^\d{6}$/);
  const u = users[0];
  assert.notEqual(u.resetPasswordToken, sentEmails[0].code); // hashed, not the plain code
  assert.equal(u.resetPasswordToken.length, 64);
  assert.ok(u.resetPasswordExpires > new Date());
});

test('forgot-password gives the same 200 for an unknown email and sends nothing', async () => {
  const r = await call(auth.forgotPassword, { email: 'nobody@example.com' });
  assert.equal(r.status, 200);
  assert.equal(sentEmails.length, 0);
});

test('reset-password with the right code changes the password and clears the code', async () => {
  await call(auth.forgotPassword, { email: 'mia@example.com' });
  const { code } = sentEmails[0];
  const r = await call(auth.resetPassword, { email: 'mia@example.com', code, password: 'NewPassw0rd!' });
  assert.equal(r.status, 200);
  const u = users[0];
  assert.equal(u.password, 'NewPassw0rd!'); // the real model hashes this on save
  assert.equal(u.resetPasswordToken, null);
  assert.equal(u.resetPasswordExpires, null);

  // the same code can't be used twice
  const again = await call(auth.resetPassword, { email: 'mia@example.com', code, password: 'Another123!' });
  assert.equal(again.status, 400);
});

test('reset-password rejects a wrong code and counts the attempt', async () => {
  await call(auth.forgotPassword, { email: 'mia@example.com' });
  const wrong = sentEmails[0].code === '000000' ? '111111' : '000000';
  const r = await call(auth.resetPassword, { email: 'mia@example.com', code: wrong, password: 'NewPassw0rd!' });
  assert.equal(r.status, 400);
  assert.equal(users[0].resetPasswordAttempts, 1);
  assert.equal(users[0].password, 'old-hash');
});

test(`after ${MAX_RESET_ATTEMPTS} wrong codes even the right code stops working`, async () => {
  await call(auth.forgotPassword, { email: 'mia@example.com' });
  const { code } = sentEmails[0];
  const wrong = code === '000000' ? '111111' : '000000';
  for (let i = 0; i < MAX_RESET_ATTEMPTS; i++) {
    await call(auth.resetPassword, { email: 'mia@example.com', code: wrong, password: 'NewPassw0rd!' });
  }
  const r = await call(auth.resetPassword, { email: 'mia@example.com', code, password: 'NewPassw0rd!' });
  assert.equal(r.status, 400);
  assert.match(r.body.error, /Too many/);
  assert.equal(users[0].password, 'old-hash');
  assert.equal(users[0].resetPasswordToken, null); // code was killed
});

test('reset-password rejects an expired code', async () => {
  await call(auth.forgotPassword, { email: 'mia@example.com' });
  users[0].resetPasswordExpires = new Date(Date.now() - 1000);
  const r = await call(auth.resetPassword, { email: 'mia@example.com', code: sentEmails[0].code, password: 'NewPassw0rd!' });
  assert.equal(r.status, 400);
  assert.equal(users[0].password, 'old-hash');
});

test('reset-password needs email, code and an 8+ character password', async () => {
  assert.equal((await call(auth.resetPassword, { email: 'mia@example.com', password: 'NewPassw0rd!' })).status, 400);
  assert.equal((await call(auth.resetPassword, { code: '123456', password: 'NewPassw0rd!' })).status, 400);
  await call(auth.forgotPassword, { email: 'mia@example.com' });
  const r = await call(auth.resetPassword, { email: 'mia@example.com', code: sentEmails[0].code, password: 'short' });
  assert.equal(r.status, 400);
});

test('a new request replaces the old code', async () => {
  await call(auth.forgotPassword, { email: 'mia@example.com' });
  await call(auth.forgotPassword, { email: 'mia@example.com' });
  const [first, second] = sentEmails;
  if (first.code === second.code) return; // 1 in a million, nothing to compare
  const old = await call(auth.resetPassword, { email: 'mia@example.com', code: first.code, password: 'NewPassw0rd!' });
  assert.equal(old.status, 400);
  const fresh = await call(auth.resetPassword, { email: 'mia@example.com', code: second.code, password: 'NewPassw0rd!' });
  assert.equal(fresh.status, 200);
});
