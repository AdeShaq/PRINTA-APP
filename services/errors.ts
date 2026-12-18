import { ApiError } from './appwrite';

/**
 * Turn an Appwrite or Function error into a message that is safe and useful to
 * show. Never surfaces stack traces or internal details.
 */
export function friendlyAuthError(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  const e = err as { code?: number; type?: string; message?: string } | null;
  switch (e?.type) {
    case 'user_invalid_credentials':
      return 'Incorrect email or password.';
    case 'user_already_exists':
    case 'user_email_already_exists':
      return 'An account with this email already exists. Try signing in or resetting your password.';
    case 'user_blocked':
      return 'This account has been disabled. Contact support if you think this is a mistake.';
    case 'user_password_recently_used':
      return 'Choose a password you have not used recently.';
    case 'password_personal_data':
    case 'user_password_personal_data':
      return 'Do not use your name, email or phone number in your password.';
    case 'password_recently_used':
      return 'Choose a password you have not used recently.';
    case 'user_invalid_token':
      return 'This link is invalid or has expired. Please request a new one.';
    case 'general_argument_invalid':
      if (e.message?.toLowerCase().includes('password')) return 'Choose a stronger password (at least 10 characters, not a common password).';
      if (e.message?.toLowerCase().includes('email')) return 'Enter a valid email address.';
      break;
  }
  if (e?.code === 429) return 'Too many attempts. Please wait a few minutes and try again.';
  if (e?.code === 0 || (typeof navigator !== 'undefined' && !navigator.onLine)) return 'You appear to be offline. Check your connection and try again.';
  return 'Something went wrong. Please try again.';
}
