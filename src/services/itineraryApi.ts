import {
  generateItineraryWithGemini,
  healItineraryWithGemini,
} from '@/services/gemini';
import {
  GenerateItineraryPayload,
  HealItineraryPayload,
  ItineraryItem,
  Trip,
} from '@/types/itinerary';

// Configurable backend URL: defaults to local dev server or Vercel deployed endpoint
const DEFAULT_BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3001';

function resolveBackendUrl(url: string): string {
  const isAndroid =
    process.env.EXPO_OS === 'android' ||
    (typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent));

  if (isAndroid && (url.includes('localhost') || url.includes('127.0.0.1'))) {
    return url.replace('localhost', '10.0.2.2').replace('127.0.0.1', '10.0.2.2');
  }
  return url;
}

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
 * Call the Scout backend endpoint to generate a base itinerary.
 * If backend is offline/unreachable, generates directly via Gemini AI.
 * NEVER returns default fallback/canned listings.
 */
export async function apiGenerateItinerary(
  payload: GenerateItineraryPayload,
  backendUrl: string = DEFAULT_BACKEND_URL
): Promise<GenerateResponse> {
  const resolvedApiKey =
    payload.apiKey?.trim() ||
    (process.env.EXPO_PUBLIC_GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim() ||
    undefined;

  const requestPayload: GenerateItineraryPayload = {
    ...payload,
    ...(resolvedApiKey ? { apiKey: resolvedApiKey } : {}),
  };

  const targetBackend = resolveBackendUrl(backendUrl);

  // Attempt backend endpoint
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 35000);

  try {
    const response = await fetch(`${targetBackend}/api/itinerary/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestPayload),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || `Server responded with ${response.status}`);
    }

    return data as GenerateResponse;
  } catch (backendErr: any) {
    clearTimeout(timeoutId);
    console.warn(
      `[Scout API] Backend at ${targetBackend} unavailable (${backendErr?.message || 'error'}). Generating real dynamic itinerary via Gemini AI...`
    );

    // Fall back to direct real Gemini AI generation (no canned mock listings)
    try {
      return await generateItineraryWithGemini(resolvedApiKey, payload);
    } catch (aiErr: any) {
      throw new Error(
        `Failed to generate itinerary for "${payload.destination}": ${aiErr.message || backendErr.message}`
      );
    }
  }
}

/**
 * Call the Scout backend endpoint to heal an itinerary in real-time.
 * If backend is offline/unreachable, recalculates dynamically via Gemini AI.
 */
export async function apiHealItinerary(
  payload: HealItineraryPayload,
  currentItems: ItineraryItem[],
  currentTrip: Trip,
  backendUrl: string = DEFAULT_BACKEND_URL
): Promise<HealResponse> {
  const resolvedApiKey =
    payload.apiKey?.trim() ||
    (process.env.EXPO_PUBLIC_GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim() ||
    undefined;

  const requestPayload: HealItineraryPayload = {
    ...payload,
    ...(resolvedApiKey ? { apiKey: resolvedApiKey } : {}),
  };

  const targetBackend = resolveBackendUrl(backendUrl);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(`${targetBackend}/api/itinerary/heal`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestPayload),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || `Failed to heal itinerary (HTTP ${response.status})`);
    }

    return data as HealResponse;
  } catch (backendErr: any) {
    clearTimeout(timeoutId);
    console.warn(
      `[Scout API] Backend at ${targetBackend} unavailable (${backendErr?.message || 'error'}). Recalculating schedule dynamically via Gemini AI...`
    );

    try {
      return await healItineraryWithGemini(resolvedApiKey, payload, currentItems, currentTrip);
    } catch (aiErr: any) {
      throw new Error(
        `Failed to recalculate itinerary: ${aiErr.message || backendErr.message}`
      );
    }
  }
}
