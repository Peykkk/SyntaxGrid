import crypto from 'node:crypto';

export const CODE_TTL_MS = 10 * 60 * 1000;
export const RESEND_COOLDOWN_MS = 45 * 1000;
export const SEND_WINDOW_MS = 60 * 60 * 1000;
export const MAX_SENDS_PER_HOUR = 5;
export const MAX_VERIFY_ATTEMPTS = 5;
export const MAX_STORED_USERS = 5000;

interface StoredCodeRecord {
  email: string;
  salt: string;
  hash: string;
  expiresAt: number;
  attempts: number;
}

interface SendHistory {
  lastSentAt: number;
  sentTimestamps: number[];
}

export function generateSixDigitCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashVerificationCode(code: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${code.trim()}`).digest('hex');
}

export function verifyCodeHash(code: string, salt: string, expectedHexHash: string): boolean {
  const actualHex = hashVerificationCode(code, salt);
  const actualBuf = Buffer.from(actualHex, 'hex');
  const expectedBuf = Buffer.from(expectedHexHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildVerificationEmailContent(params: {
  code: string;
  displayName?: string;
}): { subject: string; text: string; html: string } {
  const safeName = (params.displayName ?? '').trim().slice(0, 40) || 'Student';
  const escapedName = escapeHtml(safeName);
  const escapedCode = escapeHtml(params.code);

  return {
    subject: 'Your SyntaxGrid Verification Code',
    text: `Hi ${safeName},\n\nYour SyntaxGrid verification code is: ${params.code}\n\nThis code expires in 10 minutes. If you did not create or link an account on SyntaxGrid, you can safely ignore this email.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#090B0E; color:#E2E8F0; padding:32px; border-radius:12px;">
        <div style="max-width:480px; margin:0 auto; background:#11151B; border:1px solid #232B36; border-radius:12px; padding:28px;">
          <h1 style="margin:0 0 12px; font-size:20px; color:#22D3EE;">SyntaxGrid</h1>
          <p style="margin:0 0 16px; font-size:14px; color:#CBD5E1; line-height:1.5;">
            Hi ${escapedName}, enter this 6-digit code in SyntaxGrid to verify your email address:
          </p>
          <div style="margin:20px 0; padding:16px; background:#090B0E; border:1px solid #2C3644; border-radius:8px; text-align:center; font-size:28px; font-weight:700; letter-spacing:8px; color:#F8FAFC; font-family:ui-monospace, SFMono-Regular, Menlo, monospace;">
            ${escapedCode}
          </div>
          <p style="margin:0; font-size:12px; color:#94A3B8; line-height:1.5;">
            This code expires in 10 minutes. Never share it with anyone. If you did not request this email, you can ignore it.
          </p>
        </div>
      </div>
    `.trim(),
  };
}

export type IssueCodeResult =
  | { ok: true; code: string; expiresAt: number }
  | { ok: false; status: 429; retryAfterSeconds: number; message: string };

export type VerifyCodeResult =
  | { ok: true }
  | { ok: false; status: 400 | 429; message: string };

function capMapSize<K, V>(map: Map<K, V>, maxSize: number): void {
  while (map.size > maxSize) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}

export function createEmailCodeStore() {
  const codes = new Map<string, StoredCodeRecord>();
  const history = new Map<string, SendHistory>();
  const verifiedUsers = new Map<string, { email: string; verifiedAt: string }>();

  function pruneExpired(now: number): void {
    for (const [uid, record] of codes.entries()) {
      if (record.expiresAt <= now) codes.delete(uid);
    }
    for (const [uid, h] of history.entries()) {
      h.sentTimestamps = h.sentTimestamps.filter((ts) => now - ts < SEND_WINDOW_MS);
      if (h.sentTimestamps.length === 0 && now - h.lastSentAt >= RESEND_COOLDOWN_MS) {
        history.delete(uid);
      }
    }
    capMapSize(codes, MAX_STORED_USERS);
    capMapSize(history, MAX_STORED_USERS);
    capMapSize(verifiedUsers, MAX_STORED_USERS);
  }

  return {
    issue(uid: string, email: string, now = Date.now()): IssueCodeResult {
      pruneExpired(now);
      const prev = history.get(uid) ?? { lastSentAt: 0, sentTimestamps: [] };
      const sinceLast = now - prev.lastSentAt;
      if (prev.lastSentAt > 0 && sinceLast < RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.max(1, Math.ceil((RESEND_COOLDOWN_MS - sinceLast) / 1000));
        return {
          ok: false,
          status: 429,
          retryAfterSeconds,
          message: `Please wait ${retryAfterSeconds}s before requesting another code.`,
        };
      }
      if (prev.sentTimestamps.length >= MAX_SENDS_PER_HOUR) {
        const oldest = prev.sentTimestamps[0];
        const retryAfterSeconds = Math.max(1, Math.ceil((SEND_WINDOW_MS - (now - oldest)) / 1000));
        return {
          ok: false,
          status: 429,
          retryAfterSeconds,
          message: 'Too many verification codes requested. Try again later.',
        };
      }

      const code = generateSixDigitCode();
      const salt = crypto.randomBytes(16).toString('hex');
      const expiresAt = now + CODE_TTL_MS;
      codes.set(uid, {
        email: email.trim().toLowerCase(),
        salt,
        hash: hashVerificationCode(code, salt),
        expiresAt,
        attempts: 0,
      });
      prev.lastSentAt = now;
      prev.sentTimestamps.push(now);
      history.set(uid, prev);

      return { ok: true, code, expiresAt };
    },

    /**
     * Releases the active stored code and cooldown slot when outbound email delivery fails
     * so the user can retry right away without being blocked.
     */
    rollbackIssue(uid: string): void {
      codes.delete(uid);
      const prev = history.get(uid);
      if (prev) {
        prev.sentTimestamps.pop();
        prev.lastSentAt = prev.sentTimestamps[prev.sentTimestamps.length - 1] ?? 0;
        if (prev.sentTimestamps.length === 0) history.delete(uid);
      }
    },

    verify(uid: string, email: string, submittedCode: string, now = Date.now()): VerifyCodeResult {
      pruneExpired(now);
      const record = codes.get(uid);
      const normalizedEmail = email.trim().toLowerCase();
      if (!record || record.email !== normalizedEmail) {
        return {
          ok: false,
          status: 400,
          message: 'No active verification code found. Request a new code first.',
        };
      }
      if (record.expiresAt <= now) {
        codes.delete(uid);
        return {
          ok: false,
          status: 400,
          message: 'That verification code has expired. Request a new code.',
        };
      }
      const cleanCode = submittedCode.replace(/\s+/g, '');
      if (!/^\d{6}$/.test(cleanCode)) {
        return {
          ok: false,
          status: 400,
          message: 'Enter the 6-digit numeric verification code from your email.',
        };
      }

      if (!verifyCodeHash(cleanCode, record.salt, record.hash)) {
        record.attempts += 1;
        if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
          codes.delete(uid);
          return {
            ok: false,
            status: 429,
            message: 'Too many incorrect attempts. Request a new verification code.',
          };
        }
        const remaining = MAX_VERIFY_ATTEMPTS - record.attempts;
        return {
          ok: false,
          status: 400,
          message: `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        };
      }

      codes.delete(uid);
      verifiedUsers.set(uid, { email: normalizedEmail, verifiedAt: new Date(now).toISOString() });
      return { ok: true };
    },

    isCodeVerified(uid: string, email: string): boolean {
      const record = verifiedUsers.get(uid);
      return Boolean(record && record.email === email.trim().toLowerCase());
    },

    hasActiveCode(uid: string, now = Date.now()): boolean {
      const record = codes.get(uid);
      return Boolean(record && record.expiresAt > now);
    },
  };
}

export const PRE_SIGNUP_TOKEN_TTL_MS = 15 * 60 * 1000;

export interface PreSignupTokenResult {
  ok: true;
  email: string;
}

export interface PreSignupTokenError {
  ok: false;
  message: string;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signTokenPayload(encodedPayload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(encodedPayload).digest('base64url');
}

/**
 * Issues and consumes single-use HMAC-SHA256 pre-signup verification tokens bound to
 * an exact normalized email address so users cannot register before proving inbox ownership
 * or swap/replay tokens across emails.
 */
export function createPreSignupTokenStore(secret: string) {
  const consumedNonces = new Map<string, number>();

  function pruneConsumed(now: number): void {
    for (const [nonce, exp] of consumedNonces.entries()) {
      if (exp <= now) consumedNonces.delete(nonce);
    }
    capMapSize(consumedNonces, MAX_STORED_USERS);
  }

  return {
    issue(email: string, now = Date.now()): { token: string; expiresAt: number } {
      pruneConsumed(now);
      const normalizedEmail = email.trim().toLowerCase();
      const expiresAt = now + PRE_SIGNUP_TOKEN_TTL_MS;
      const nonce = crypto.randomBytes(16).toString('hex');
      const payload = JSON.stringify({ e: normalizedEmail, n: nonce, exp: expiresAt });
      const encoded = base64UrlEncode(payload);
      const sig = signTokenPayload(encoded, secret);
      return { token: `${encoded}.${sig}`, expiresAt };
    },

    consume(token: string, email: string, now = Date.now()): PreSignupTokenResult | PreSignupTokenError {
      pruneConsumed(now);
      const raw = token.trim();
      const dotIdx = raw.indexOf('.');
      if (dotIdx <= 0 || dotIdx === raw.length - 1 || raw.indexOf('.', dotIdx + 1) !== -1) {
        return { ok: false, message: 'Invalid email verification token. Verify your 6-digit code again.' };
      }

      const encoded = raw.slice(0, dotIdx);
      const submittedSig = raw.slice(dotIdx + 1);
      const expectedSig = signTokenPayload(encoded, secret);
      const subBuf = Buffer.from(submittedSig, 'utf8');
      const expBuf = Buffer.from(expectedSig, 'utf8');
      if (subBuf.length !== expBuf.length || !crypto.timingSafeEqual(subBuf, expBuf)) {
        return { ok: false, message: 'Invalid email verification token. Verify your 6-digit code again.' };
      }

      let parsed: { e?: unknown; n?: unknown; exp?: unknown };
      try {
        parsed = JSON.parse(base64UrlDecode(encoded)) as { e?: unknown; n?: unknown; exp?: unknown };
      } catch {
        return { ok: false, message: 'Malformed email verification token. Verify your 6-digit code again.' };
      }

      const tokenEmail = typeof parsed.e === 'string' ? parsed.e.trim().toLowerCase() : '';
      const nonce = typeof parsed.n === 'string' ? parsed.n : '';
      const exp = typeof parsed.exp === 'number' ? parsed.exp : 0;
      const normalizedEmail = email.trim().toLowerCase();

      if (!tokenEmail || !nonce || exp <= now) {
        return { ok: false, message: 'Your email verification expired. Request and verify a new 6-digit code.' };
      }
      if (tokenEmail !== normalizedEmail) {
        return { ok: false, message: 'This verification code belongs to a different email address.' };
      }
      if (consumedNonces.has(nonce)) {
        return { ok: false, message: 'This verification token has already been used. Request a new 6-digit code.' };
      }

      consumedNonces.set(nonce, exp);
      return { ok: true, email: normalizedEmail };
    },
  };
}

export function createIpRateLimiter(params: { maxRequests: number; windowMs: number }) {
  const { maxRequests, windowMs } = params;
  const buckets = new Map<string, number[]>();

  function prune(now: number): void {
    for (const [key, list] of buckets.entries()) {
      const fresh = list.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) buckets.delete(key);
      else buckets.set(key, fresh);
    }
    capMapSize(buckets, MAX_STORED_USERS);
  }

  return {
    allow(ip: string, now = Date.now()): { ok: true } | { ok: false; retryAfterSeconds: number } {
      prune(now);
      const safeKey = (ip || 'unknown').trim().slice(0, 80);
      const list = buckets.get(safeKey) ?? [];
      if (list.length >= maxRequests) {
        const oldest = list[0];
        const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
        return { ok: false, retryAfterSeconds };
      }
      list.push(now);
      buckets.set(safeKey, list);
      return { ok: true };
    },
    rollback(ip: string): void {
      const safeKey = (ip || 'unknown').trim().slice(0, 80);
      const list = buckets.get(safeKey);
      if (!list) return;
      list.pop();
      if (list.length === 0) buckets.delete(safeKey);
    },
  };
}

