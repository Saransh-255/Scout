import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthContextType } from '@/types/auth';
// Storage access commented out for now: switching to .env-only configuration.
// import { deleteSecureApiKey, getSecureApiKey, saveSecureApiKey } from '@/utils/storage';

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
        // Read directly from .env configuration
        const envKey = (
          process.env.EXPO_PUBLIC_GEMINI_API_KEY ||
          process.env.GEMINI_API_KEY ||
          ''
        ).trim();

        if (envKey.length > 0) {
          setApiKey(envKey);
        }

        // =====================================================================
        // LOCALSTORAGE / SECURE STORAGE ACCESS (COMMENTED OUT)
        // To switch back to user-entered localstorage/SecureStore implementation later,
        // uncomment the block below and remove or comment the .env check above.
        // =====================================================================
        /*
        const storedKey = await getSecureApiKey();
        if (storedKey && storedKey.trim().length > 0) {
          setApiKey(storedKey.trim());
        }
        */
      } catch (err) {
        console.warn('Failed to load API key from environment configuration:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadKey();
  }, []);

  const signIn = useCallback(async (key: string) => {
    const trimmed = key.trim();
    // To re-enable persistence to localstorage / SecureStore, uncomment below:
    // await saveSecureApiKey(trimmed);
    setApiKey(trimmed);
  }, []);

  const signOut = useCallback(async () => {
    // To re-enable persistence to localstorage / SecureStore, uncomment below:
    // await deleteSecureApiKey();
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

