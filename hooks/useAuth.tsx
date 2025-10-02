import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import type { Printer } from '../types';
import { account, createPrinterProfile, getPrinter } from '../services/appwrite';
import { ID } from 'appwrite';

interface AuthContextType {
  user: Printer | null;
  loading: boolean;
  signIn: (email: string, pass: string) => Promise<Printer>;
  signUp: (printerData: Omit<Printer, 'uid' | 'email' | 'hasSeenTour'>, email: string, pass: string) => Promise<Printer>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signIn: async () => { throw new Error('signIn function not implemented'); },
  signUp: async () => { throw new Error('signUp function not implemented'); },
  signOut: async () => { throw new Error('signOut function not implemented'); },
});

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<Printer | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const currentUser = await account.get();
        const printerProfile = await getPrinter(currentUser.$id);
        setUser(printerProfile);
      } catch (error) {
        // No session found, which is a normal state for a logged-out user
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    checkSession();
  }, []);

  const signIn = async (email: string, pass:string): Promise<Printer> => {
    try {
      await account.deleteSession('current');
    } catch (error) {
      // No session to delete, which is fine
    }
    await account.createEmailPasswordSession(email, pass);
    const currentUser = await account.get();
    const printerProfile = await getPrinter(currentUser.$id);
    if (!printerProfile) {
      throw new Error("Sign in successful, but failed to retrieve printer profile.");
    }
    setUser(printerProfile);
    return printerProfile;
  };

  const signUp = async (printerData: Omit<Printer, 'uid' | 'email' | 'hasSeenTour'>, email: string, pass: string): Promise<Printer> => {
    try {
      await account.deleteSession('current');
    } catch (error) {
        // No session to delete, which is fine
    }
    // 1. Create the Appwrite Auth user
    const newUser = await account.create(ID.unique(), email, pass, printerData.fullName);
    
    // 2. Sign the new user in to create a session
    await account.createEmailPasswordSession(email, pass);

    // 3. Create the printer profile document in the database
    await createPrinterProfile(newUser.$id, email, printerData);

    // 4. Get the newly created full profile
    const newPrinterProfile = await getPrinter(newUser.$id);
     if (!newPrinterProfile) {
      throw new Error("Sign up successful, but failed to retrieve new printer profile.");
    }
    
    setUser(newPrinterProfile);
    return newPrinterProfile;
  };

  const signOut = async (): Promise<void> => {
    await account.deleteSession('current');
    setUser(null);
  };

  const value = { user, loading, signIn, signUp, signOut };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);