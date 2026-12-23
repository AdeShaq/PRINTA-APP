// Protects password forms from guessing.
//
// The server is the real gate: Appwrite's firewall allows 20 sign-in attempts per
// network per 10 minutes and 5 reset requests per 15 minutes, and the admin login
// locks after repeated failures. This guard adds a visible, growing wait on the
// device after repeated wrong passwords, and turns every security error into a
// message people understand.

const STORAGE_KEY = 'printa_auth_guard';
const FREE_ATTEMPTS = 5;
// Waits after the 5th, 6th, 7th... failure in a row, in seconds.
const BACKOFF = [30, 60, 120, 300, 900];
// Failures older than this no longer count.
const WINDOW_MS = 30 * 60 * 1000;

type Entry = { failures: number; lockedUntil: number; last: number };
type Store = Record<string, Entry>;

function read(): Store {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch { return {}; }
}
function write(store: Store) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch { /* storage blocked */ }
}

/** One counter per form, like "printer-signin" or "admin-login". */
export function lockRemaining(form: string, now = Date.now()): number {
    const entry = read()[form];
    if (!entry) return 0;
    return Math.max(0, Math.ceil((entry.lockedUntil - now) / 1000));
}

export function recordFailure(form: string, now = Date.now()): number {
    const store = read();
    const prev = store[form];
    const failures = prev && now - prev.last < WINDOW_MS ? prev.failures + 1 : 1;
    const over = failures - FREE_ATTEMPTS;
    const wait = over >= 0 ? BACKOFF[Math.min(over, BACKOFF.length - 1)] : 0;
    store[form] = { failures, lockedUntil: now + wait * 1000, last: now };
    write(store);
    return wait;
}

export function recordSuccess(form: string) {
    const store = read();
    delete store[form];
    write(store);
}

/** Attempts left before the device makes the person wait. */
export function attemptsLeft(form: string, now = Date.now()): number {
    const entry = read()[form];
    if (!entry || now - entry.last >= WINDOW_MS) return FREE_ATTEMPTS;
    return Math.max(0, FREE_ATTEMPTS - entry.failures);
}

export function formatWait(seconds: number): string {
    if (seconds < 60) return `${seconds} second${seconds === 1 ? '' : 's'}`;
    const m = Math.ceil(seconds / 60);
    return `${m} minute${m === 1 ? '' : 's'}`;
}

export type AuthErrorKind = 'wrong-password' | 'rate-limited' | 'breached-reset' | 'breached-new' | 'weak' | 'blocked' | 'other';

/** Maps Appwrite and PRINTA errors to a kind and a message, without saying which half of a login was wrong. */
export function describeAuthError(err: any): { kind: AuthErrorKind; message: string } {
    const type: string = err?.type || '';
    const code: number = err?.code || err?.status || 0;
    if (code === 429 || type === 'general_rate_limit_exceeded') {
        return { kind: 'rate-limited', message: 'Too many attempts from this network. Wait about 10 minutes, then try again.' };
    }
    if (type === 'user_password_reset_required') {
        return { kind: 'breached-reset', message: 'This password has appeared in a data breach elsewhere, so it can no longer be used. Reset your password to continue.' };
    }
    if (type === 'password_pwned') {
        return { kind: 'breached-new', message: 'That password has appeared in a known data breach. Choose a different one.' };
    }
    if (type === 'password_recently_used' || type === 'password_personal_data') {
        return { kind: 'weak', message: type === 'password_recently_used' ? 'Choose a password you have not used recently.' : 'Your password must not contain your name, email or phone number.' };
    }
    if (type === 'user_blocked') {
        return { kind: 'blocked', message: 'This account is disabled. Contact PRINTA support.' };
    }
    if (type === 'user_invalid_credentials' || code === 401) {
        return { kind: 'wrong-password', message: 'The email or password is wrong.' };
    }
    return { kind: 'other', message: err?.message || 'Something went wrong. Please try again.' };
}
