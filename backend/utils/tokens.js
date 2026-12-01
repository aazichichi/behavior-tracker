const crypto = require('crypto');

// random token that's basically impossible to guess, for the email links (64 hex chars)
exports.newToken = () => crypto.randomBytes(32).toString('hex');

// password reset tokens get stored HASHED, so even if someone could read the db
// they still couldn't use a pending reset link. the email has the plain token,
// and when it comes back we hash it and compare
exports.hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

// how long a reset link works for
exports.RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

// --- forgot password codes ---------------------------------------------------
// the app can't really open a link from an email, so forgot password emails a
// 6 digit code instead and the user types it into the app

// random 6 digit code like "048213" (crypto, not Math.random, so it can't be predicted)
exports.newResetCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');

// we store a hash of userId + code, never the code itself. mixing in the user id
// means the same code for two different people gives two different hashes
exports.hashResetCode = (userId, code) => exports.hashToken(`${userId}:${String(code).trim()}`);

// compares two hashes without leaking timing info about how much matched
exports.sameHash = (a, b) =>
  typeof a === 'string' && typeof b === 'string' && a.length === b.length &&
  crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

// a code only works for 15 min and for 5 wrong guesses, after that you need a new one.
// (6 digits = 1,000,000 options, so 5 guesses is basically no chance of guessing it)
exports.RESET_CODE_TTL_MS = 15 * 60 * 1000;
exports.MAX_RESET_ATTEMPTS = 5;
