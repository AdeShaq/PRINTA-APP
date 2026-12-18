import React, { createContext, useState, useEffect, useContext, useCallback, ReactNode } from 'react';
import type { Models } from 'appwrite';
import type { User } from '../types';
import { account, saveProfile, clearFileAuthCache, type ProfileInput } from '../services/appwrite';
import { ID } from 'appwrite';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<User>;
  signUp: (profile: ProfileInput, email: string, password: string) => Promise<{ user: User; profileSaved: boolean }>;
  signOut: (everywhere?: boolean) => Promise<void>;
  refresh: () => Promise<User | null>;
  sendVerificationEmail: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  completePasswordReset: (userId: string, secret: string, password: string) => Promise<void>;
  confirmEmail: (userId: string, secret: string) => Promise<void>;
  forgetUser: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

/** Build an absolute link into the app that Appwrite can email to the user. */
export function appLink(route: string): string {
  return `${window.location.origin}${window.location.pathname}#${route}`;
}

function toUser(u: Models.User<Models.Preferences>): User | null {
  // Anonymous customer sessions have no email: they are not printer accounts.
  if (!u.email) return null;
  return { uid: u.$id, email: u.email, name: u.name, emailVerified: u.emailVerification };
}

async function clearCurrentSession() {
  try {
    await account.deleteSession('current');
  } catch {
    // No session to delete.
  }
  clearFileAuthCache();
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const next = toUser(await account.get());
      setUser(next);
      return next;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const signIn = async (email: string, password: string) => {
    await clearCurrentSession();
    await account.createEmailPasswordSession(email.trim(), password);
    const next = toUser(await account.get());
    if (!next) throw new Error('This account cannot sign in here.');
    setUser(next);
    return next;
  };

  const signUp = async (profile: ProfileInput, email: string, password: string) => {
    await clearCurrentSession();
    const created = await account.create(ID.unique(), email.trim(), password, profile.fullName);
    await account.createEmailPasswordSession(email.trim(), password);

    // If saving the profile fails the account still exists; the dashboard then
    // shows the profile form so the printer can finish setting up.
    let profileSaved = true;
    try {
      await saveProfile(profile, true);
    } catch (err) {
      console.error('Profile setup failed after sign-up', err);
      profileSaved = false;
    }
    try {
      await account.createVerification(appLink('/verify-email'));
    } catch (err) {
      console.error('Could not send verification email', err);
    }
    const next: User = { uid: created.$id, email: created.email, name: created.name, emailVerified: false };
    setUser(next);
    return { user: next, profileSaved };
  };

  const signOut = async (everywhere = false) => {
    try {
      if (everywhere) await account.deleteSessions();
      else await account.deleteSession('current');
    } finally {
      clearFileAuthCache();
      setUser(null);
    }
  };

  const sendVerificationEmail = async () => {
    await account.createVerification(appLink('/verify-email'));
  };

  const requestPasswordReset = async (email: string) => {
    try {
      await account.createRecovery(email.trim(), appLink('/reset-password'));
    } catch (err: any) {
      // Do not reveal whether an account exists for this email.
      if (err?.code === 404) return;
      throw err;
    }
  };

  const completePasswordReset = async (userId: string, secret: string, password: string) => {
    await account.updateRecovery(userId, secret, password);
  };

  const confirmEmail = async (userId: string, secret: string) => {
    await account.updateVerification(userId, secret);
    await refresh();
  };

  /** Drop local state after the account was deleted server-side. */
  const forgetUser = () => {
    clearFileAuthCache();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{
      user, loading, signIn, signUp, signOut, refresh, sendVerificationEmail,
      requestPasswordReset, completePasswordReset, confirmEmail, forgetUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
