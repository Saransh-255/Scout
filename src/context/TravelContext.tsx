import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ItineraryItem, Trip } from '@/types/itinerary';
import { TravelData } from '@/types/travel';
import {
  deleteItineraryData,
  deleteTravelData,
  getItineraryData,
  getTravelData,
  SavedItineraryData,
  saveItineraryData,
  saveTravelData,
} from '@/utils/storage';

export type TravelContextType = {
  travelData: TravelData | null;
  savedItinerary: SavedItineraryData | null;
  isLoading: boolean;
  isItineraryLoading: boolean;
  saveTravelDetails: (data: TravelData) => Promise<void>;
  clearTravelDetails: () => Promise<void>;
  saveActiveItinerary: (
    trip: Trip,
    items: ItineraryItem[],
    healingSummary?: string | null
  ) => Promise<void>;
  clearActiveItinerary: () => Promise<void>;
};

const TravelContext = createContext<TravelContextType>({
  travelData: null,
  savedItinerary: null,
  isLoading: true,
  isItineraryLoading: true,
  saveTravelDetails: async () => {},
  clearTravelDetails: async () => {},
  saveActiveItinerary: async () => {},
  clearActiveItinerary: async () => {},
});

export function TravelProvider({ children }: { children: React.ReactNode }) {
  const [travelData, setTravelData] = useState<TravelData | null>(null);
  const [savedItinerary, setSavedItinerary] = useState<SavedItineraryData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isItineraryLoading, setIsItineraryLoading] = useState(true);

  useEffect(() => {
    async function loadInitialData() {
      try {
        const [storedTravel, storedItinerary] = await Promise.all([
          getTravelData(),
          getItineraryData(),
        ]);

        if (storedItinerary && storedItinerary.trip) {
          setSavedItinerary(storedItinerary);
          const tripTravelData: TravelData = {
            destination: storedItinerary.trip.destination,
            documentId: storedItinerary.trip.documentId || storedTravel?.documentId || null,
            startDate: String(storedItinerary.trip.startDate),
            endDate: String(storedItinerary.trip.endDate),
            pacing:
              (storedItinerary.trip.preferences?.pacing as 'relaxed' | 'moderate' | 'intense') ||
              storedTravel?.pacing ||
              'moderate',
          };
          setTravelData(storedTravel || tripTravelData);
        } else if (storedTravel) {
          setTravelData(storedTravel);
        }
      } catch (err) {
        console.warn('Failed to load travel / itinerary details from storage:', err);
      } finally {
        setIsLoading(false);
        setIsItineraryLoading(false);
      }
    }
    loadInitialData();
  }, []);

  const saveTravelDetails = useCallback(async (data: TravelData) => {
    await saveTravelData(data);
    setTravelData(data);
  }, []);

  const saveActiveItinerary = useCallback(
    async (trip: Trip, items: ItineraryItem[], healingSummary?: string | null) => {
      const data: SavedItineraryData = {
        trip,
        itineraryItems: items,
        healingSummary: healingSummary || null,
        savedAt: new Date().toISOString(),
      };
      await saveItineraryData(data);
      setSavedItinerary(data);

      // Keep travelData reactive & synchronized across the app
      const syncTravel: TravelData = {
        destination: trip.destination,
        documentId: trip.documentId || travelData?.documentId || null,
        startDate: String(trip.startDate),
        endDate: String(trip.endDate),
        arrivalTime: trip.arrivalTime || travelData?.arrivalTime || '14:00',
        departureTime: trip.departureTime || travelData?.departureTime || '11:00',
        pacing:
          (trip.preferences?.pacing as 'relaxed' | 'moderate' | 'intense') ||
          travelData?.pacing ||
          'moderate',
      };
      await saveTravelData(syncTravel);
      setTravelData(syncTravel);
    },
    [travelData]
  );

  const clearActiveItinerary = useCallback(async () => {
    await deleteItineraryData();
    setSavedItinerary(null);
  }, []);

  const clearTravelDetails = useCallback(async () => {
    await Promise.all([deleteTravelData(), deleteItineraryData()]);
    setTravelData(null);
    setSavedItinerary(null);
  }, []);

  return (
    <TravelContext.Provider
      value={{
        travelData,
        savedItinerary,
        isLoading,
        isItineraryLoading,
        saveTravelDetails,
        clearTravelDetails,
        saveActiveItinerary,
        clearActiveItinerary,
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

