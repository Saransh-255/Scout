import {
  generateItineraryWithGemini,
  healItineraryWithGemini,
} from '@/services/gemini';
import { getSecureApiKey } from '@/utils/storage';
import {
  GenerateItineraryPayload,
  HealItineraryPayload,
  ItineraryItem,
  Trip,
} from '@/types/itinerary';

export type GenerateResponse = {
  success: boolean;
  message?: string;
  trip: Trip;
  itineraryItems: ItineraryItem[];
  error?: string;
};

export type HealResponse = {
  success: boolean;
  message?: string;
  healingSummary?: string;
  trip: Trip;
  skippedItem: ItineraryItem;
  itineraryItems: ItineraryItem[];
  error?: string;
};

/**
 * Generate a complete, dynamic base itinerary directly using built-in Gemini AI.
 * Never checks or waits on a remote Vercel backend.
 */
export async function apiGenerateItinerary(
  payload: GenerateItineraryPayload
): Promise<GenerateResponse> {
  const resolvedApiKey =
    payload.apiKey?.trim() ||
    (await getSecureApiKey())?.trim() ||
    undefined;

  return await generateItineraryWithGemini(resolvedApiKey, payload);
}

/**
 * Heals an itinerary in real-time directly using built-in Gemini AI.
 * Never checks or waits on a remote Vercel backend.
 */
export async function apiHealItinerary(
  payload: HealItineraryPayload,
  currentItems: ItineraryItem[],
  currentTrip: Trip
): Promise<HealResponse> {
  const resolvedApiKey =
    payload.apiKey?.trim() ||
    (await getSecureApiKey())?.trim() ||
    undefined;

  return await healItineraryWithGemini(resolvedApiKey, payload, currentItems, currentTrip);
}
