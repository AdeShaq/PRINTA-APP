import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import type { User, Printer } from '../types';
import { mockFirebaseAuth } from '../services/firebase.mock';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, pass: string) => Promise<User>;
  signUp: (printerData: Omit<Printer, 'uid'>) => Promise<User>;
  signOut: () => Promise<void>;
}

// Create a default no-op implementation for the context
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
    // onAuthStateChanged returns an unsubscribe function
    const unsubscribe = mockFirebaseAuth.onAuthStateChanged(firebaseUser => {
      setUser(firebaseUser);
      setLoading(false);
    });
    
    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, []);

  const value = {
    user,
    loading,
    signIn: mockFirebaseAuth.signInWithEmail,
    signUp: mockFirebaseAuth.signUpWithEmail,
    signOut: mockFirebaseAuth.signOut,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);