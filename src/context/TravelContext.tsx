import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { TravelData } from '@/types/travel';
import { deleteTravelData, getTravelData, saveTravelData } from '@/utils/storage';

export type TravelContextType = {
  travelData: TravelData | null;
  isLoading: boolean;
  saveTravelDetails: (data: TravelData) => Promise<void>;
  clearTravelDetails: () => Promise<void>;
};

const TravelContext = createContext<TravelContextType>({
  travelData: null,
  isLoading: true,
  saveTravelDetails: async () => {},
  clearTravelDetails: async () => {},
});

export function TravelProvider({ children }: { children: React.ReactNode }) {
  const [travelData, setTravelData] = useState<TravelData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadTravel() {
      try {
        const stored = await getTravelData();
        if (stored) {
          setTravelData(stored);
        }
      } catch (err) {
        console.warn('Failed to load travel details from storage:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadTravel();
  }, []);

  const saveTravelDetails = useCallback(async (data: TravelData) => {
    await saveTravelData(data);
    setTravelData(data);
  }, []);

  const clearTravelDetails = useCallback(async () => {
    await deleteTravelData();
    setTravelData(null);
  }, []);

  return (
    <TravelContext.Provider
      value={{
        travelData,
        isLoading,
        saveTravelDetails,
        clearTravelDetails,
      }}
    >
      {children}
    </TravelContext.Provider>
  );
}

export function useTravel(): TravelContextType {
  const context = useContext(TravelContext);
  if (!context) {
    throw new Error('useTravel must be used within a TravelProvider');
  }
  return context;
}

// Alias for backwards compatibility
export const useTravelContext = useTravel;

