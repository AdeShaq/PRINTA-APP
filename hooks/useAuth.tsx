import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import type { User, Printer } from '../types';
import { supabase } from '../services/supabase';
import type { Session, User as SupabaseUser } from '@supabase/supabase-js';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, pass: string) => Promise<User>;
  signUp: (printerData: Omit<Printer, 'uid' | 'email'>, email: string, pass: string) => Promise<User>;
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
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const getSession = async () => {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
            setUser({ uid: session.user.id, email: session.user.email || null });
        }
        setLoading(false);
    };

    getSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser({ uid: session.user.id, email: session.user.email || null });
      } else {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, pass: string): Promise<User> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: pass });
    if (error) throw error;
    if (!data.user) throw new Error("Sign in failed, no user returned.");
    return { uid: data.user.id, email: data.user.email || null };
  };

  const signUp = async (printerData: Omit<Printer, 'uid' | 'email'>, email: string, pass: string): Promise<User> => {
    const { data, error } = await supabase.auth.signUp({ 
        email, 
        password: pass,
        options: {
            data: {
                fullName: printerData.fullName,
                // Supabase requires profile data to be nested under `options.data`
                // However, we will create the profile manually for better control.
            }
        }
    });

    if (error) throw error;
    if (!data.user) throw new Error("Sign up failed, no user returned.");

    // Create a document in the 'printers' table for the new user
    const newPrinter: Omit<Printer, 'uid'> & { uid: string } = { ...printerData, email, uid: data.user.id };
    const { error: insertError } = await supabase.from('printers').insert(newPrinter);

    if (insertError) {
        // Optional: Attempt to delete the auth user if profile creation fails
        // This is complex, for an MVP we can let it be and log the error.
        console.error("Failed to create printer profile:", insertError);
        throw new Error("Could not create your profile. Please contact support.");
    }

    return { uid: data.user.id, email: data.user.email || null };
  };

  const signOut = async (): Promise<void> => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const value = { user, loading, signIn, signUp, signOut };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);