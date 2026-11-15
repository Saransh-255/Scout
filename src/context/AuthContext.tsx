import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthContextType } from '@/types/auth';
import { deleteSecureApiKey, getSecureApiKey, saveSecureApiKey } from '@/utils/storage';

const AuthContext = createContext<AuthContextType>({
  apiKey: null,
  isLoading: true,
  signIn: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadKey() {
      try {
        // Read directly from local storage / SecureStore
        const storedKey = await getSecureApiKey();
        if (storedKey && storedKey.trim().length > 0) {
          setApiKey(storedKey.trim());
        } else {
          setApiKey(null);
        }
      } catch (err) {
        console.warn('Failed to load API key from local storage:', err);
        setApiKey(null);
      } finally {
        setIsLoading(false);
      }
    }
    loadKey();
  }, []);

  const signIn = useCallback(async (key: string) => {
    const trimmed = key.trim();
    await saveSecureApiKey(trimmed);
    setApiKey(trimmed);
  }, []);

  const signOut = useCallback(async () => {
    await deleteSecureApiKey();
    setApiKey(null);
  }, []);

  return (
    <AuthContext.Provider value={{ apiKey, isLoading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

