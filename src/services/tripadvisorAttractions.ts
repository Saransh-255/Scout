export interface TripAdvisorAttraction {
  title: string;
  category: string;
  rank?: number | null;
  rating?: number | null;
  reviewCount?: string | null;
  description: string;
  neighborhood?: string | null;
}

export interface TripAdvisorAttractionsResponse {
  success: boolean;
  geoId: string;
  url: string;
  destination?: string;
  challengeDetected?: boolean;
  source?: string;
  attractions: TripAdvisorAttraction[];
  error?: string;
}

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

export function extractGeoId(documentId: string | null | undefined): string | null {
  if (!documentId) return null;
  const match = String(documentId).match(/\d+/);
  return match ? match[0] : null;
}

/**
 * Fetches TripAdvisor attractions for a given documentId/geoId.
 * Calls the Scout backend proxy /api/destinations/attractions which:
 * 1. Fetches https://www.tripadvisor.com/Attractions-g[GEO_ID]-Activities-oa0.html
 * 2. Uses Gemini 3.5 Flash-Lite to extract the structured listings from the HTML
 */
export async function fetchTripAdvisorAttractions(
  documentId: string,
  destination: string = '',
  backendUrl: string = DEFAULT_BACKEND_URL
): Promise<TripAdvisorAttractionsResponse> {
  const geoId = extractGeoId(documentId);
  if (!geoId) {
    throw new Error(`Invalid destination documentId: "${documentId}". Could not extract numeric Geo ID.`);
  }

  const targetBackend = resolveBackendUrl(backendUrl);
  const endpoint = `${targetBackend}/api/destinations/attractions?documentId=${encodeURIComponent(
    documentId
  )}&destination=${encodeURIComponent(destination)}`;

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }

    return data as TripAdvisorAttractionsResponse;
  } catch (err: any) {
    console.warn(`[TripAdvisor Attractions] Backend query failed (${err.message}).`);
    return {
      success: false,
      geoId,
      url: `https://www.tripadvisor.com/Attractions-g${geoId}-Activities-oa0.html`,
      destination,
      attractions: [],
      error: err.message,
    };
  }
}

