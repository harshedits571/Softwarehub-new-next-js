// Server-side in-memory guard for OTP rate limiting, brute-force protection, and replay prevention.

interface RateEntry {
  count: number;
  resetAt: number;
}

const sendLimits = new Map<string, RateEntry>();
const verifyAttempts = new Map<string, { fails: number; expiresAt: number }>();
const usedTokens = new Map<string, number>();

const SEND_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_SENDS_PER_WINDOW = 5;
const MAX_VERIFY_FAILS = 5;

function pruneExpired() {
  const now = Date.now();
  if (sendLimits.size > 500) {
    for (const [k, v] of sendLimits) {
      if (now > v.resetAt) sendLimits.delete(k);
    }
  }
  if (verifyAttempts.size > 500) {
    for (const [k, v] of verifyAttempts) {
      if (now > v.expiresAt) verifyAttempts.delete(k);
    }
  }
  if (usedTokens.size > 500) {
    for (const [k, exp] of usedTokens) {
      if (now > exp) usedTokens.delete(k);
    }
  }
}

export function checkSendOtpLimit(email: string, ip: string): { allowed: boolean; retryAfterSec?: number } {
  pruneExpired();
  const now = Date.now();
  for (const key of [`email:${email}`, `ip:${ip}`]) {
    const entry = sendLimits.get(key);
    if (entry && now < entry.resetAt) {
      if (entry.count >= MAX_SENDS_PER_WINDOW) {
        return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
      }
      entry.count += 1;
    } else {
      sendLimits.set(key, { count: 1, resetAt: now + SEND_WINDOW_MS });
    }
  }
  return { allowed: true };
}

export function isTokenLockedOrUsed(token: string): string | null {
  pruneExpired();
  if (usedTokens.has(token)) {
    return "This verification code has already been used. Please request a new one.";
  }
  const attempts = verifyAttempts.get(token);
  if (attempts && attempts.fails >= MAX_VERIFY_FAILS) {
    return "Too many wrong attempts. Please request a new verification code.";
  }
  return null;
}

export function recordVerifyFailure(token: string, expiresAt: number): number {
  const current = verifyAttempts.get(token);
  const fails = (current?.fails || 0) + 1;
  verifyAttempts.set(token, { fails, expiresAt });
  return Math.max(0, MAX_VERIFY_FAILS - fails);
}

export function markTokenUsed(token: string, expiresAt: number) {
  usedTokens.set(token, expiresAt);
  verifyAttempts.delete(token);
}
