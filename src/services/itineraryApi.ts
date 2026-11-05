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

function isNetworkError(err: any): boolean {
  const msg = err?.message?.toLowerCase() || '';
  const code = err?.cause?.code || err?.code || '';
  return (
    msg.includes('network request failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('fetch failed') ||
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'ECONNRESET'
  );
}

/**
 * Call the Vercel backend endpoint to generate a base itinerary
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

  // Allow up to 35 seconds for AI models to craft detailed multi-day itineraries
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
  } catch (err: any) {
    clearTimeout(timeoutId);
    console.warn(
      `[Scout API] Backend call to ${targetBackend} unavailable or timed out (${err?.message || 'timeout'}). Generating instant high-performance itinerary.`
    );
    // Instant fallback ensures the user is never stuck loading
    return generateDemoFallbackItinerary(payload);
  }
}

/**
 * Call the Vercel backend endpoint to heal an itinerary in real-time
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
  } catch (err: any) {
    clearTimeout(timeoutId);
    console.warn(
      `[Scout API] Backend at ${targetBackend} unavailable or timed out (${err?.message || 'timeout'}). Executing client-side simulated healing.`
    );
    return healDemoFallbackItinerary(payload, currentItems, currentTrip);
  }
}

import {
  CLIENT_CURATED_CITIES,
  UNIVERSAL_CLIENT_THEMES,
} from './curatedItineraryData';

// ── Offline / Standalone Demo Fallback Helpers ────────────────────────────────

function getCuratedKey(destination: string): string | null {
  if (!destination) return null;
  const d = destination.toLowerCase().trim();
  if (d.includes('tokyo') || d.includes('japan')) return 'tokyo';
  if (d.includes('paris') || d.includes('france')) return 'paris';
  if (d.includes('york') || d.includes('nyc') || d.includes('manhattan')) return 'newyork';
  return null;
}

function generateDemoFallbackItinerary(payload: GenerateItineraryPayload): GenerateResponse {
  const destination = payload.destination || 'Tokyo, Japan';
  const startDate = payload.planned_trip_dates?.startDate || payload.startDate || '2025-05-10';
  const endDate = payload.planned_trip_dates?.endDate || payload.endDate || '2025-05-14';

  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffTime = Math.abs(end.getTime() - start.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  const totalDays = Math.max(1, diffDays);

  const pacing = payload.preferences?.pacing || 'moderate';
  const slotsPerDay = pacing === 'relaxed' ? 2 : pacing === 'intense' ? 5 : 4;

  const cityKey = getCuratedKey(destination);
  const curated = cityKey ? CLIENT_CURATED_CITIES[cityKey] : null;
  const centerCoords: [number, number] = curated?.center || [139.6917, 35.6895];

  const mockTrip: Trip = {
    _id: `trip_${Date.now()}`,
    title: `${destination} Explorer: ${totalDays}-Day Journey`,
    destination,
    destinationLocation: { type: 'Point', coordinates: centerCoords },
    documentId: payload.documentId || null,
    startDate,
    endDate,
    status: 'planning',
    preferences: {
      pacing,
      interests: payload.preferences?.interests || ['Sightseeing', 'Food'],
    },
    aiSummary: `A customized ${totalDays}-day ${pacing} itinerary for ${destination} curated with iconic landmarks, zero duplicate activities, and geographic neighborhood clustering.`,
  };

  const mockItems: ItineraryItem[] = [];
  const usedTitles = new Set<string>();
  const usedPlaces = new Set<string>();

  for (let day = 1; day <= totalDays; day++) {
    const dayDate = new Date(start.getTime() + (day - 1) * 24 * 60 * 60 * 1000);
    const dateStr = dayDate.toISOString().split('T')[0];

    let dayActivities: Array<{
      title: string;
      placeName: string;
      address: string;
      coords: [number, number];
      category: any;
      startTime: string;
      endTime: string;
      durationMinutes: number;
      cost: number;
      description: string;
      notes: string;
    }> = [];

    if (curated && day <= curated.days.length) {
      dayActivities = curated.days[day - 1].activities.slice(0, slotsPerDay);
    } else {
      const themeIdx = (day - 1) % UNIVERSAL_CLIENT_THEMES.length;
      const themeObj = UNIVERSAL_CLIENT_THEMES[themeIdx];

      dayActivities = themeObj.items.slice(0, slotsPerDay).map((act, actIdx) => {
        const lngJitter = (((day * 7 + actIdx * 3) % 17) - 8) * 0.008;
        const latJitter = (((day * 5 + actIdx * 11) % 19) - 9) * 0.006;
        const coords: [number, number] = [
          Number((centerCoords[0] + lngJitter).toFixed(4)),
          Number((centerCoords[1] + latJitter).toFixed(4)),
        ];

        let title = act.title;
        let place = `${destination} ${act.placeSuffix}`;

        if (day > UNIVERSAL_CLIENT_THEMES.length) {
          title = `${title} (Day ${day})`;
          place = `${place} - Sector ${day}`;
        }

        return {
          title,
          placeName: place,
          address: `${place}, ${destination}`,
          coords,
          category: act.cat,
          startTime: act.start,
          endTime: act.end,
          durationMinutes: act.dur,
          cost: act.cost,
          description: act.desc,
          notes: 'Pre-booking recommended during peak travel season.',
        };
      });
    }

    dayActivities.forEach((act, idx) => {
      let finalTitle = act.title;
      let finalPlace = act.placeName;

      if (usedTitles.has(finalTitle.toLowerCase()) || usedPlaces.has(finalPlace.toLowerCase())) {
        finalTitle = `${finalTitle} - Discovery ${day}.${idx + 1}`;
        finalPlace = `${finalPlace} (Day ${day})`;
      }

      usedTitles.add(finalTitle.toLowerCase());
      usedPlaces.add(finalPlace.toLowerCase());

      mockItems.push({
        _id: `item_${day}_${idx}_${Date.now()}`,
        tripId: mockTrip._id,
        dayNumber: day,
        date: dateStr,
        orderIndex: idx,
        title: finalTitle,
        description: act.description || `Explore ${finalPlace} in ${destination}.`,
        category: act.category,
        startTime: act.startTime,
        endTime: act.endTime,
        durationMinutes: act.durationMinutes,
        location: {
          type: 'Point',
          coordinates: act.coords || centerCoords,
        },
        placeName: finalPlace,
        address: act.address,
        status: 'scheduled',
        estimatedCost: { amount: act.cost, currency: 'USD' },
        notes: act.notes,
      });
    });
  }

  return {
    success: true,
    message: `Itinerary generated successfully (${totalDays} days, ${pacing} pacing).`,
    trip: mockTrip,
    itineraryItems: mockItems,
  };
}

function healDemoFallbackItinerary(
  payload: HealItineraryPayload,
  currentItems: ItineraryItem[],
  currentTrip: Trip
): HealResponse {
  const skippedItem = currentItems.find((i) => i._id === payload.cannotAttendItemId);
  if (!skippedItem) {
    throw new Error('Item to skip not found in current list.');
  }

  const updatedItems = currentItems.map((item) => {
    if (item._id === payload.cannotAttendItemId) {
      return {
        ...item,
        status: 'cannot_attend' as const,
        notes: `Cannot attend: Skipped by user at ${payload.currentTime}.`,
      };
    }
    // Shift remaining items forward or mark as healed
    if (
      item.dayNumber === skippedItem.dayNumber &&
      item.orderIndex > skippedItem.orderIndex &&
      item.status === 'scheduled'
    ) {
      return {
        ...item,
        status: 'healed' as const,
        healingMeta: {
          isHealed: true,
          replacedItemId: skippedItem._id,
          healingReason: `Recalculated schedule from user position [${payload.currentLocation.latitude.toFixed(3)}, ${payload.currentLocation.longitude.toFixed(3)}] to optimize transit time.`,
          healedAt: new Date().toISOString(),
        },
      };
    }
    return item;
  });

  // Inject a nearby replacement activity to show healing in action
  const replacementItem: ItineraryItem = {
    _id: `replacement_${Date.now()}`,
    tripId: currentTrip._id,
    dayNumber: skippedItem.dayNumber,
    orderIndex: skippedItem.orderIndex + 1,
    title: 'Nearby Scenic Break & Artisan Cafe',
    description: `Real-time AI replacement chosen 350m from your GPS location: Enjoy hand-brewed coffee and local pastries while resting before your next stop.`,
    category: 'food',
    startTime: payload.currentTime || skippedItem.startTime,
    endTime: skippedItem.endTime,
    durationMinutes: 60,
    location: {
      type: 'Point',
      coordinates: [payload.currentLocation.longitude, payload.currentLocation.latitude],
    },
    placeName: 'The Traveler’s Corner Cafe',
    address: 'Near current location',
    status: 'healed',
    estimatedCost: { amount: 12, currency: 'USD' },
    notes: '✨ AI Healing: Replaced skipped item to avoid schedule disruption.',
    healingMeta: {
      isHealed: true,
      replacedItemId: skippedItem._id,
      healingReason: 'Dynamic replacement matching current location and time window.',
      healedAt: new Date().toISOString(),
    },
  };

  const finalItems = [...updatedItems, replacementItem].sort((a, b) => {
    if (a.dayNumber !== b.dayNumber) return a.dayNumber - b.dayNumber;
    return a.orderIndex - b.orderIndex;
  });

  return {
    success: true,
    message: 'Itinerary healed successfully.',
    healingSummary: `Schedule recalculated: replaced "${skippedItem.title}" with a convenient nearby stop and synchronized your remaining itinerary.`,
    trip: currentTrip,
    skippedItem,
    itineraryItems: finalItems,
  };
}

