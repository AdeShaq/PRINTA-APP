import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import type { Printer } from '../types';
import { account, createPrinterProfile, getPrinter, resetSessionCaches, type ProfileFields } from '../services/appwrite';
import { ID } from 'appwrite';

interface AuthContextType {
  user: Printer | null;
  loading: boolean;
  signIn: (email: string, pass: string) => Promise<Printer>;
  signUp: (printerData: ProfileFields, email: string, pass: string, acceptTerms: boolean) => Promise<Printer>;
  signOut: (everywhere?: boolean) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (userId: string, secret: string, password_new: string) => Promise<void>;
  setUser: (printer: Printer | null) => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signIn: async () => { throw new Error('signIn function not implemented'); },
  signUp: async () => { throw new Error('signUp function not implemented'); },
  signOut: async () => { throw new Error('signOut function not implemented'); },
  sendPasswordReset: async () => { throw new Error('sendPasswordReset function not implemented'); },
  updatePassword: async () => { throw new Error('updatePassword function not implemented'); },
  setUser: () => {},
});

async function clearCurrentSession() {
  try {
    await account.deleteSession('current');
  } catch {
    // No session to delete, which is fine
  }
  resetSessionCaches();
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<Printer | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const currentUser = await account.get();
        // Anonymous customer sessions and admin accounts are not printers.
        if (!currentUser.email || (currentUser.labels || []).includes('admin')) {
          setUser(null);
          return;
        }
        setUser(await getPrinter(currentUser.$id));
      } catch {
        // No session found, which is a normal state for a logged-out user
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    checkSession();
  }, []);

  const signIn = async (email: string, pass: string): Promise<Printer> => {
    await clearCurrentSession();
    await account.createEmailPasswordSession(email.trim(), pass);
    const currentUser = await account.get();
    // An admin who signs in on the printer page is sent to the admin dashboard.
    // A full page load lets the admin area pick up the new session.
    if ((currentUser.labels || []).includes('admin')) {
      window.location.assign('/admin/dashboard');
      return new Promise<Printer>(() => {}); // keep the form busy while the page changes
    }
    const printerProfile = await getPrinter(currentUser.$id);
    if (!printerProfile) {
      throw new Error('Sign in successful, but no printer profile was found for this account.');
    }
    setUser(printerProfile);
    return printerProfile;
  };

  const signUp = async (printerData: ProfileFields, email: string, pass: string, acceptTerms: boolean): Promise<Printer> => {
    await clearCurrentSession();
    // 1. Create the Appwrite Auth user and sign in.
    await account.create(ID.unique(), email.trim(), pass, printerData.fullName);
    await account.createEmailPasswordSession(email.trim(), pass);
    // 2. The server validates the profile, generates the printer code and stores it.
    const profile = await createPrinterProfile(printerData, acceptTerms);
    setUser(profile);
    return profile;
  };

  const signOut = async (everywhere = false): Promise<void> => {
    try {
      if (everywhere) await account.deleteSessions();
      else await account.deleteSession('current');
    } finally {
      resetSessionCaches();
      setUser(null);
    }
  };

  const sendPasswordReset = async (email: string) => {
    try {
      await account.createRecovery(email.trim(), window.location.origin + '/reset-password');
    } catch (err: any) {
      // Do not reveal whether an account exists for this email.
      if (err?.code !== 404) throw err;
    }
  };

  const updatePassword = async (userId: string, secret: string, password_new: string) => {
    await account.updateRecovery(userId, secret, password_new);
  };

  const value = { user, loading, signIn, signUp, signOut, sendPasswordReset, updatePassword, setUser };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
