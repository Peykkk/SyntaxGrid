import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildVerificationEmailContent,
  CODE_TTL_MS,
  createEmailCodeStore,
  createIpRateLimiter,
  createPreSignupTokenStore,
  escapeHtml,
  MAX_SENDS_PER_HOUR,
  MAX_VERIFY_ATTEMPTS,
  PRE_SIGNUP_TOKEN_TTL_MS,
  RESEND_COOLDOWN_MS,
} from './emailCodeStore';

test('emailCodeStore issues 6-digit codes, verifies once, and rejects reuse', () => {
  const store = createEmailCodeStore();
  const issued = store.issue('u1', 'student@example.com', 1000);
  assert.equal(issued.ok, true);
  if (!issued.ok) return;
  assert.match(issued.code, /^\d{6}$/);

  const ok = store.verify('u1', 'student@example.com', issued.code, 2000);
  assert.deepEqual(ok, { ok: true });
  assert.equal(store.isCodeVerified('u1', 'student@example.com'), true);

  const reuse = store.verify('u1', 'student@example.com', issued.code, 3000);
  assert.equal(reuse.ok, false);
});

test('emailCodeStore enforces resend cooldown, hourly cap, expiry, and attempt limit', () => {
  const store = createEmailCodeStore();
  const t0 = 1_000_000;
  const first = store.issue('u2', 'a@example.com', t0);
  assert.equal(first.ok, true);

  const tooSoon = store.issue('u2', 'a@example.com', t0 + 5_000);
  assert.equal(tooSoon.ok, false);
  if (!tooSoon.ok) assert.equal(tooSoon.status, 429);

  // Max attempts lockout
  for (let i = 0; i < MAX_VERIFY_ATTEMPTS; i++) {
    const res = store.verify('u2', 'a@example.com', '000000', t0 + 1_000);
    assert.equal(res.ok, false);
  }
  assert.equal(store.hasActiveCode('u2', t0 + 2_000), false);

  // Expiry
  const expIssued = store.issue('u3', 'b@example.com', t0);
  assert.equal(expIssued.ok, true);
  if (expIssued.ok) {
    const expired = store.verify('u3', 'b@example.com', expIssued.code, t0 + CODE_TTL_MS + 1);
    assert.equal(expired.ok, false);
  }

  // Hourly cap
  let t = t0;
  for (let i = 0; i < MAX_SENDS_PER_HOUR; i++) {
    const r = store.issue('u4', 'c@example.com', t);
    assert.equal(r.ok, true);
    t += RESEND_COOLDOWN_MS + 1000;
  }
  const blocked = store.issue('u4', 'c@example.com', t);
  assert.equal(blocked.ok, false);
});

test('emailCodeStore rollback clears code and cooldown after failed send', () => {
  const store = createEmailCodeStore();
  const issued = store.issue('u5', 'd@example.com', 1000);
  assert.equal(issued.ok, true);
  store.rollbackIssue('u5');
  assert.equal(store.hasActiveCode('u5', 1500), false);
  const retry = store.issue('u5', 'd@example.com', 2000);
  assert.equal(retry.ok, true);
});

test('buildVerificationEmailContent escapes HTML safely', () => {
  const email = buildVerificationEmailContent({
    code: '123456',
    displayName: '<script>alert(1)</script>',
  });
  assert.equal(escapeHtml('<b>x</b>'), '&lt;b&gt;x&lt;/b&gt;');
  assert.equal(email.html.includes('<script>'), false);
  assert.equal(email.html.includes('123456'), true);
});

test('preSignupTokenStore binds email, rejects tamper/expiry/wrong email, and prevents replay', () => {
  const store = createPreSignupTokenStore('test-secret-key-123456');
  const t0 = 5_000_000;
  const { token } = store.issue('Student@Example.com', t0);

  // Wrong email rejected
  assert.equal(store.consume(token, 'attacker@example.com', t0 + 1000).ok, false);

  // Tampered signature rejected
  assert.equal(store.consume(`${token}x`, 'student@example.com', t0 + 1000).ok, false);

  // Expired token rejected
  assert.equal(store.consume(token, 'student@example.com', t0 + PRE_SIGNUP_TOKEN_TTL_MS + 1).ok, false);

  // Valid single-use consume succeeds
  const ok = store.consume(token, 'student@example.com', t0 + 2000);
  assert.deepEqual(ok, { ok: true, email: 'student@example.com' });

  // Replay rejected
  assert.equal(store.consume(token, 'student@example.com', t0 + 3000).ok, false);
});

test('ipRateLimiter blocks bursts and recovers after window expires', () => {
  const limiter = createIpRateLimiter({ maxRequests: 2, windowMs: 10_000 });
  assert.equal(limiter.allow('1.2.3.4', 1000).ok, true);
  assert.equal(limiter.allow('1.2.3.4', 2000).ok, true);
  const blocked = limiter.allow('1.2.3.4', 3000);
  assert.equal(blocked.ok, false);
  limiter.rollback('1.2.3.4');
  assert.equal(limiter.allow('1.2.3.4', 3500).ok, true);
  assert.equal(limiter.allow('1.2.3.4', 15_000).ok, true);
});

