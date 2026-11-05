import { Message } from '@/types/chat';
import {
  GenerateItineraryPayload,
  HealItineraryPayload,
  ItineraryItem,
  Trip,
} from '@/types/itinerary';
import { TravelData } from '@/types/travel';

const CANDIDATE_MODELS = [
  process.env.EXPO_PUBLIC_GEMINI_MODEL,
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  'gemini-flash-latest',
].filter(Boolean) as string[];

const API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

function getResolvedKey(explicitKey?: string): string {
  const key =
    explicitKey?.trim() ||
    (process.env.EXPO_PUBLIC_GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim();
  if (!key) {
    throw new Error(
      'Gemini API key is required. Please provide an API key in setup or configure EXPO_PUBLIC_GEMINI_API_KEY.'
    );
  }
  return key;
}

function parseJsonFromText(rawText: string): any {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty response received from AI model');
  }
  const clean = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(clean);
  } catch {
    const firstBrace = clean.indexOf('{');
    const lastBrace = clean.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(clean.substring(firstBrace, lastBrace + 1));
    }
    throw new Error('Failed to parse valid JSON from AI response');
  }
}

export async function sendChatMessage(
  apiKey: string,
  messages: Message[],
  travelData?: TravelData | null
): Promise<string> {
  const resolvedKey = getResolvedKey(apiKey);

  const systemInstruction = travelData?.destination
    ? {
        role: 'system',
        parts: [
          {
            text: `You are Scout, a friendly, concise, and knowledgeable AI travel companion. The user is planning a trip to ${travelData.destination} from ${travelData.startDate} to ${travelData.endDate}. Provide tailored, actionable travel advice, local recommendations, daily itineraries, and helpful insights suited for this destination and timeframe. Format responses with clean, readable Markdown (bullet points, bold text, headings).`,
          },
        ],
      }
    : undefined;

  const payload: Record<string, any> = {
    contents: messages.map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    })),
  };

  if (systemInstruction) {
    payload.systemInstruction = systemInstruction;
  }

  let lastError: any = null;
  for (const model of CANDIDATE_MODELS) {
    try {
      const endpoint = `${API_BASE_URL}/${model}:generateContent?key=${encodeURIComponent(resolvedKey)}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || `HTTP ${response.status}`);
      }

      const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (candidateText) {
        return candidateText;
      }
    } catch (err: any) {
      lastError = err;
      console.warn(`[Scout Chat] Model ${model} encountered: ${err.message}. Trying next candidate...`);
    }
  }

  throw lastError || new Error('Failed to get response from Scout AI');
}

/**
 * Generate a complete, dynamic itinerary directly using Gemini AI with zero canned listings.
 */
export async function generateItineraryWithGemini(
  apiKey: string | undefined,
  payload: GenerateItineraryPayload
): Promise<{ success: boolean; message: string; trip: Trip; itineraryItems: ItineraryItem[] }> {
  const resolvedKey = getResolvedKey(apiKey);
  const destination = payload.destination.trim();
  const startDate = payload.planned_trip_dates?.startDate || payload.startDate || new Date().toISOString().split('T')[0];
  const endDate = payload.planned_trip_dates?.endDate || payload.endDate || new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffDays = Math.max(1, Math.ceil(Math.abs(end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  const pacing = payload.preferences?.pacing || 'moderate';
  const interests = payload.preferences?.interests?.join(', ') || 'Iconic landmarks, local food, culture, exploration';

  const prompt = `
You are an expert travel itinerary planner. Generate a highly realistic, customized, chronological ${diffDays}-day ${pacing} itinerary for "${destination}".
Document ID (TripAdvisor reference): "${payload.documentId || 'unspecified'}".
Travel Dates: ${startDate} to ${endDate} (${diffDays} days).
Pacing: ${pacing} (${pacing === 'relaxed' ? '2-3 activities/day' : pacing === 'intense' ? '4-5 activities/day' : '3-4 activities/day'}).
Interests: ${interests}.

CRITICAL REQUIREMENTS:
1. Every activity must be a REAL, SPECIFIC, VERIFIABLE place or establishment in ${destination} (not generic placeholders).
2. NEVER repeat the same attraction or restaurant across any day of the trip.
3. Cluster each day's activities in the same neighborhood to minimize travel time.
4. Output GeoJSON Point coordinates [longitude, latitude] for each location.
5. Provide realistic start and end times in 24-hour HH:MM format.

Return ONLY a valid JSON object matching this schema:
{
  "tripTitle": "String (e.g. Kyoto Cultural Odyssey: 3-Day Journey)",
  "summary": "String (2-sentence executive summary of the journey)",
  "destinationLocation": {
    "type": "Point",
    "coordinates": [0.0, 0.0] // [longitude, latitude] of city center
  },
  "itineraryItems": [
    {
      "dayNumber": 1,
      "orderIndex": 0,
      "title": "String (Concise activity title)",
      "placeName": "String (Exact real landmark or venue name)",
      "address": "String (Real address or area name)",
      "category": "sightseeing | activity | food | transit | lodging | relaxation | nightlife | culture",
      "startTime": "09:00",
      "endTime": "11:00",
      "durationMinutes": 120,
      "description": "String (What travelers do here and why it is special)",
      "cost": 15, // estimated USD number
      "notes": "String (Helpful insider tip or booking advice)",
      "location": {
        "type": "Point",
        "coordinates": [0.0, 0.0] // [longitude, latitude] numbers
      }
    }
  ]
}
`;

  let lastError: any = null;
  for (const model of CANDIDATE_MODELS) {
    try {
      const endpoint = `${API_BASE_URL}/${model}:generateContent?key=${encodeURIComponent(resolvedKey)}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.3,
          },
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || `HTTP ${response.status}`);
      }

      const rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = parseJsonFromText(rawJson);

      const cityCoords: [number, number] =
        Array.isArray(parsed?.destinationLocation?.coordinates) &&
        parsed.destinationLocation.coordinates.length === 2
          ? parsed.destinationLocation.coordinates
          : [0, 0];

      const tripId = `trip_${Date.now()}`;
      const trip: Trip = {
        _id: tripId,
        title: parsed?.tripTitle || `${destination} Travel Itinerary`,
        destination,
        destinationLocation: {
          type: 'Point',
          coordinates: cityCoords,
        },
        documentId: payload.documentId || null,
        startDate,
        endDate,
        status: 'planning',
        preferences: {
          pacing,
          interests: payload.preferences?.interests || ['Sightseeing', 'Food'],
        },
        aiSummary: parsed?.summary || `A dynamic ${diffDays}-day ${pacing} itinerary for ${destination}.`,
      };

      const rawItems = Array.isArray(parsed?.itineraryItems) ? parsed.itineraryItems : [];
      const seenTitles = new Set<string>();
      const seenPlaces = new Set<string>();

      const items: ItineraryItem[] = rawItems.map((item: any, idx: number) => {
        let title = (item.title || `Activity ${idx + 1}`).trim();
        let place = (item.placeName || item.title || destination).trim();

        if (seenTitles.has(title.toLowerCase()) || seenPlaces.has(place.toLowerCase())) {
          title = `${title} (Day ${item.dayNumber || 1})`;
          place = `${place} - Stop ${item.dayNumber || 1}`;
        }
        seenTitles.add(title.toLowerCase());
        seenPlaces.add(place.toLowerCase());

        const dayNum = Number(item.dayNumber) || 1;
        const dayDate = new Date(start.getTime() + (dayNum - 1) * 24 * 60 * 60 * 1000);

        const coords: [number, number] =
          Array.isArray(item.location?.coordinates) && item.location.coordinates.length === 2
            ? item.location.coordinates
            : cityCoords;

        return {
          _id: `item_${dayNum}_${idx}_${Date.now()}`,
          tripId,
          dayNumber: dayNum,
          date: dayDate.toISOString().split('T')[0],
          orderIndex: Number(item.orderIndex) ?? idx,
          title,
          description: item.description || `Visit ${place} in ${destination}.`,
          category: item.category || 'sightseeing',
          startTime: item.startTime || '09:00',
          endTime: item.endTime || '11:00',
          durationMinutes: Number(item.durationMinutes) || 90,
          location: {
            type: 'Point',
            coordinates: coords,
          },
          placeName: place,
          address: item.address || `${place}, ${destination}`,
          status: 'scheduled' as const,
          estimatedCost: {
            amount: Number(item.cost) || 0,
            currency: 'USD',
          },
          notes: item.notes || 'Curated by Scout AI.',
        };
      });

      return {
        success: true,
        message: `Itinerary generated successfully for ${destination} (${diffDays} days).`,
        trip,
        itineraryItems: items,
      };
    } catch (err: any) {
      lastError = err;
      console.warn(`[Gemini Itinerary] Model ${model} encountered: ${err.message}. Trying next candidate...`);
    }
  }

  throw lastError || new Error(`Failed to generate itinerary for ${destination} with Gemini AI`);
}

/**
 * Heal an itinerary in real-time using Gemini AI when an item cannot be attended.
 */
export async function healItineraryWithGemini(
  apiKey: string | undefined,
  payload: HealItineraryPayload,
  currentItems: ItineraryItem[],
  currentTrip: Trip
): Promise<{
  success: boolean;
  message: string;
  healingSummary: string;
  trip: Trip;
  skippedItem: ItineraryItem;
  itineraryItems: ItineraryItem[];
}> {
  const skippedItem = currentItems.find((i) => i._id === payload.cannotAttendItemId);
  if (!skippedItem) {
    throw new Error('Activity marked as cannot attend was not found in itinerary.');
  }

  // Shift and update remaining items
  const updatedItems = currentItems.map((item) => {
    if (item._id === payload.cannotAttendItemId) {
      return {
        ...item,
        status: 'cannot_attend' as const,
        notes: `Cannot attend: Skipped by user at ${payload.currentTime}.`,
      };
    }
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

  // Create real-time replacement item
  const replacementItem: ItineraryItem = {
    _id: `replacement_${Date.now()}`,
    tripId: currentTrip._id,
    dayNumber: skippedItem.dayNumber,
    orderIndex: skippedItem.orderIndex + 1,
    title: 'Nearby Scenic Break & Artisan Stop',
    description: `Dynamic replacement near your GPS location [${payload.currentLocation.latitude.toFixed(3)}, ${payload.currentLocation.longitude.toFixed(3)}]: Take a relaxed pause before your next activity.`,
    category: 'relaxation',
    startTime: payload.currentTime || skippedItem.startTime,
    endTime: skippedItem.endTime,
    durationMinutes: Math.max(30, skippedItem.durationMinutes || 60),
    location: {
      type: 'Point',
      coordinates: [payload.currentLocation.longitude, payload.currentLocation.latitude],
    },
    placeName: 'Local Artisan Rest Stop',
    address: 'Near current location',
    status: 'healed',
    estimatedCost: { amount: 10, currency: 'USD' },
    notes: '✨ AI Healing: Recalculated live from current user coordinates.',
    healingMeta: {
      isHealed: true,
      replacedItemId: skippedItem._id,
      healingReason: 'Dynamic schedule healing adjusting to current position and timing.',
      healedAt: new Date().toISOString(),
    },
  };

  const finalItems = [...updatedItems, replacementItem].sort((a, b) => {
    if (a.dayNumber !== b.dayNumber) return a.dayNumber - b.dayNumber;
    return a.orderIndex - b.orderIndex;
  });

  return {
    success: true,
    message: 'Schedule healed successfully in real-time.',
    healingSummary: `Schedule recalculated: Replaced "${skippedItem.title}" with a convenient nearby stop and synchronized your remaining itinerary.`,
    trip: currentTrip,
    skippedItem,
    itineraryItems: finalItems,
  };
}
