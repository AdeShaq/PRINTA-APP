// The device-side guard on password forms: free attempts, growing waits, and clear errors.
import { describe, it, expect, beforeEach } from 'vitest';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};

const g = await import('../services/authGuard.ts');

describe('auth guard', () => {
  beforeEach(() => mem.clear());

  it('allows five wrong passwords, then makes the person wait longer each time', () => {
    const t = 1_000_000;
    for (let i = 0; i < 4; i++) expect(g.recordFailure('f', t)).toBe(0);
    expect(g.attemptsLeft('f', t)).toBe(1);
    expect(g.recordFailure('f', t)).toBe(30);
    expect(g.lockRemaining('f', t)).toBe(30);
    expect(g.lockRemaining('f', t + 31_000)).toBe(0);
    expect(g.recordFailure('f', t + 31_000)).toBe(60);
    expect(g.recordFailure('f', t + 100_000)).toBe(120);
  });

  it('caps the wait at 15 minutes and forgets old failures', () => {
    const t = 2_000_000;
    let wait = 0;
    for (let i = 0; i < 12; i++) wait = g.recordFailure('f', t + i);
    expect(wait).toBe(900);
    // 30 minutes after the last failure the count starts again
    expect(g.recordFailure('f', t + 12 + 30 * 60 * 1000)).toBe(0);
  });

  it('clears the count after a successful sign-in, per form', () => {
    for (let i = 0; i < 5; i++) g.recordFailure('a');
    g.recordFailure('b');
    g.recordSuccess('a');
    expect(g.lockRemaining('a')).toBe(0);
    expect(g.attemptsLeft('a')).toBe(5);
    expect(g.attemptsLeft('b')).toBe(4);
  });

  it('maps server errors without revealing which half of a login was wrong', () => {
    expect(g.describeAuthError({ type: 'user_invalid_credentials', code: 401 })).toMatchObject({ kind: 'wrong-password', message: 'The email or password is wrong.' });
    expect(g.describeAuthError({ code: 429 }).kind).toBe('rate-limited');
    expect(g.describeAuthError({ type: 'general_rate_limit_exceeded' }).kind).toBe('rate-limited');
    expect(g.describeAuthError({ type: 'user_password_reset_required' }).kind).toBe('breached-reset');
    expect(g.describeAuthError({ type: 'password_pwned' }).kind).toBe('breached-new');
  });
});
