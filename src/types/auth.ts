export type AuthContextType = {
  apiKey: string | null;
  isLoading: boolean;
  signIn: (key: string) => Promise<void>;
  signOut: () => Promise<void>;
};

