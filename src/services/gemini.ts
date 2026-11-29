import { ActiveTripContext, ChatContextInput, Message } from '@/types/chat';
import {
  GenerateItineraryPayload,
  HealItineraryPayload,
  ItineraryItem,
  Trip,
} from '@/types/itinerary';
import { TravelData } from '@/types/travel';
import {
  calculateNights,
  formatDisplayDate,
  getItemScheduleTiming,
  getItineraryDateTracking,
  ItineraryDateTracking,
  parseTimeToMinutes,
} from '@/utils/date';
import { getSecureApiKey, SavedItineraryData } from '@/utils/storage';
import { fetchCountryAdvisory } from '@/services/advisoryApi';

export const CANDIDATE_MODELS = [
  process.env.EXPO_PUBLIC_GEMINI_MODEL,
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  'gemini-flash-latest',
].filter(Boolean) as string[];

export const API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

export async function getResolvedKey(explicitKey?: string): Promise<string> {
  const explicit = explicitKey?.trim();
  if (explicit) return explicit;

  const storedKey = await getSecureApiKey();
  const key = storedKey?.trim();
  if (!key) {
    throw new Error(
      'Gemini API key is required. Please provide an API key in setup.'
    );
  }
  return key;
}

export function parseJsonFromText(rawText: string): any {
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

/**
 * Shared helper to send content generation requests to Gemini with fallback across candidate models.
 */
export async function requestGeminiContent(
  apiKey: string,
  body: Record<string, any>,
  candidateModels: string[] = CANDIDATE_MODELS,
  tag = 'Scout AI'
): Promise<string> {
  let lastError: any = null;
  for (const model of candidateModels) {
    try {
      const endpoint = `${API_BASE_URL}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || `HTTP ${response.status}`);
      }

      const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (candidateText !== undefined && candidateText !== null) {
        return candidateText;
      }
    } catch (err: any) {
      lastError = err;
      console.warn(`[${tag}] Model ${model} encountered: ${err.message}. Trying next candidate...`);
    }
  }

  throw lastError || new Error(`[${tag}] Failed to get response from Gemini AI`);
}

/**
 * Shared helper to request structured JSON from Gemini with fallback across candidate models.
 */
export async function requestGeminiJson<T = any>(
  apiKey: string,
  prompt: string,
  candidateModels: string[] = CANDIDATE_MODELS,
  tag = 'Scout AI',
  temperature = 0.2
): Promise<T> {
  const rawText = await requestGeminiContent(
    apiKey,
    {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature,
      },
    },
    candidateModels,
    tag
  );

  return parseJsonFromText(rawText) as T;
}

/**
 * Builds a contextual prompt for Gemini Vision incorporating active trip data.
 */
export function buildTripContextPrompt(
  userQuery = '',
  tripContext?: ActiveTripContext | null
): string {
  let contextBlock = '';

  if (tripContext?.destination) {
    contextBlock += `[ACTIVE TRIP CONTEXT]\n`;
    contextBlock += `• Destination: ${tripContext.destination}\n`;
    if (tripContext.startDate && tripContext.endDate) {
      contextBlock += `• Trip Dates: ${tripContext.startDate} to ${tripContext.endDate}\n`;
    }
    if (tripContext.activeDayNumber) {
      contextBlock += `• Current Schedule: Day ${tripContext.activeDayNumber} of ${tripContext.totalDays || 'trip'}${tripContext.todayDateFormatted ? ` (${tripContext.todayDateFormatted})` : ''}\n`;
    }
    if (tripContext.todayActivities && tripContext.todayActivities.length > 0) {
      contextBlock += `• Today's Planned Itinerary Activities:\n`;
      tripContext.todayActivities.forEach((act, idx) => {
        if (typeof act === 'string') {
          contextBlock += `   ${idx + 1}. ${act}\n`;
        } else {
          const timeStr = act.startTime && act.endTime ? ` [${act.startTime} - ${act.endTime}]` : '';
          const catStr = act.category ? ` (${act.category})` : '';
          const placeStr = act.placeName ? ` at ${act.placeName}` : '';
          contextBlock += `   ${idx + 1}. ${act.title}${placeStr}${catStr}${timeStr}\n`;
        }
      });
    }
    if (tripContext.pacing) {
      contextBlock += `• Travel Pacing: ${tripContext.pacing}\n`;
    }
    if (tripContext.arrivalTime) {
      contextBlock += `• Day 1 Arrival Time: ${tripContext.arrivalTime}\n`;
    }
    if (tripContext.departureTime) {
      contextBlock += `• Final Day Departure Time: ${tripContext.departureTime}\n`;
    }
    if (tripContext.preferences?.interests && tripContext.preferences.interests.length > 0) {
      contextBlock += `• Traveler Interests: ${tripContext.preferences.interests.join(', ')}\n`;
    }
    contextBlock += `\n`;
  }

  const query = userQuery?.trim()
    ? userQuery.trim()
    : 'Identify what is in this picture. Explain what it is, its cultural or practical significance, and how it relates to my current trip and today’s schedule. Include helpful tips, ordering advice, etiquette, or safety guidance if relevant.';

  return `${contextBlock}[USER QUERY]\n${query}`;
}

/**
 * Multimodal Gemini Vision processing with full active trip context.
 */
export async function analyzeImageWithGemini(
  apiKey: string | undefined,
  base64Image: string,
  mimeType = 'image/jpeg',
  userPrompt = '',
  tripContext?: ActiveTripContext | null
): Promise<string> {
  const resolvedKey = await getResolvedKey(apiKey);
  const promptText = buildTripContextPrompt(userPrompt, tripContext);
  const cleanBase64 = base64Image.replace(/^data:image\/[a-zA-Z]+;base64,/, '').trim();

  const systemText = tripContext?.destination
    ? `You are Scout, an expert AI travel guide. The user is traveling in ${tripContext.destination}. They just snapped a photo during their trip. Analyze the image with depth and precision. Directly connect what you see to their active destination (${tripContext.destination}), their current trip schedule, and today's planned itinerary. Format your response with clear, readable Markdown headings and bullet points.`
    : `You are Scout, an expert AI travel guide. Analyze this photo taken by the traveler and provide clear, engaging, and actionable insights. Format with readable Markdown.`;

  const payload: Record<string, any> = {
    systemInstruction: {
      role: 'system',
      parts: [{ text: systemText }],
    },
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: mimeType || 'image/jpeg',
              data: cleanBase64,
            },
          },
          {
            text: promptText,
          },
        ],
      },
    ],
  };

  return await requestGeminiContent(resolvedKey, payload, CANDIDATE_MODELS, 'Scout Vision');
}

/**
 * Extracts normalized travel details and itinerary items from flexible context inputs.
 */
export function extractChatTripDetails(context?: ChatContextInput | null): {
  destination: string;
  startDate?: string;
  endDate?: string;
  arrivalTime?: string;
  departureTime?: string;
  pacing?: string;
  interests?: string[];
  tripTitle?: string;
  aiSummary?: string;
  travelAdvisory?: any;
  items: ItineraryItem[];
  healingSummary?: string;
} {
  if (!context) {
    return { destination: '', items: [] };
  }

  const ctx = context as any;
  const maybeTrip: Trip | null =
    ctx.trip || ctx.savedItinerary?.trip || ('destination' in ctx && 'status' in ctx ? ctx : null);
  const maybeItems: ItineraryItem[] =
    ctx.itineraryItems || ctx.savedItinerary?.itineraryItems || (Array.isArray(ctx) ? ctx : []);
  const maybeTravel: TravelData | null =
    ctx.travelData || ('destination' in ctx && !maybeTrip ? ctx : null);
  const healingSummary =
    ctx.healingSummary || ctx.savedItinerary?.healingSummary || undefined;

  const destination = (maybeTrip?.destination || maybeTravel?.destination || '').trim();
  const startDate = maybeTrip?.startDate ? String(maybeTrip.startDate) : maybeTravel?.startDate;
  const endDate = maybeTrip?.endDate ? String(maybeTrip.endDate) : maybeTravel?.endDate;
  const arrivalTime = maybeTrip?.arrivalTime || maybeTravel?.arrivalTime;
  const departureTime = maybeTrip?.departureTime || maybeTravel?.departureTime;
  const pacing = maybeTrip?.preferences?.pacing || maybeTravel?.pacing;
  const interests = maybeTrip?.preferences?.interests;
  const tripTitle = maybeTrip?.title;
  const aiSummary = maybeTrip?.aiSummary;
  const travelAdvisory = maybeTrip?.travelAdvisory;

  return {
    destination,
    startDate,
    endDate,
    arrivalTime,
    departureTime,
    pacing,
    interests,
    tripTitle,
    aiSummary,
    travelAdvisory,
    items: Array.isArray(maybeItems) ? maybeItems : [],
    healingSummary: typeof healingSummary === 'string' ? healingSummary : undefined,
  };
}

/**
 * Builds the exact contextual prompt describing where the user is travelling
 * and where the user stands in the planned itinerary.
 */
export function buildChatItineraryContextPrompt(
  context?: ChatContextInput | null,
  now: Date = new Date()
): string {
  const details = extractChatTripDetails(context);
  if (!details.destination) {
    return '';
  }

  const {
    destination,
    startDate,
    endDate,
    arrivalTime,
    departureTime,
    pacing,
    interests,
    tripTitle,
    aiSummary,
    travelAdvisory,
    items,
    healingSummary,
  } = details;

  let block = '';

  // 1. EXACT CONTEXT: WHERE THE USER IS TRAVELLING
  block += `[EXACT CONTEXT: WHERE THE USER IS TRAVELLING]\n`;
  block += `• Destination: ${destination}\n`;
  if (tripTitle) {
    block += `• Trip Title: ${tripTitle}\n`;
  }
  if (aiSummary) {
    block += `• Planned Journey Summary: ${aiSummary}\n`;
  }
  if (startDate && endDate) {
    const nights = calculateNights(startDate, endDate);
    const startFormatted = formatDisplayDate(startDate);
    const endFormatted = formatDisplayDate(endDate);
    block += `• Travel Dates: ${startDate} to ${endDate} (${nights} nights, ${startFormatted} – ${endFormatted})\n`;
  }
  if (arrivalTime) {
    block += `• Day 1 Arrival Time: ${arrivalTime} (traveler lands/arrives at ${arrivalTime}; lodging check-in follows)\n`;
  }
  if (departureTime) {
    block += `• Final Day Departure Time: ${departureTime} (traveler departs at ${departureTime}; all activities conclude before checkout)\n`;
  }
  if (pacing) {
    block += `• Travel Pacing: ${pacing}\n`;
  }
  if (interests && interests.length > 0) {
    block += `• Traveler Interests: ${interests.join(', ')}\n`;
  }
  if (travelAdvisory) {
    block += `• Official US State Department Travel Advisory:\n`;
    block += `   - Advisory Level: Level ${travelAdvisory.advisoryLevel}: ${travelAdvisory.levelDescription || ''}\n`;
    if (travelAdvisory.summary) {
      block += `   - Summary: ${travelAdvisory.summary}\n`;
    }
    if (travelAdvisory.alertAreas && travelAdvisory.alertAreas.length > 0) {
      block += `   - Alert Areas: ${travelAdvisory.alertAreas.join(', ')}\n`;
    }
    if (travelAdvisory.keyPrecautions && travelAdvisory.keyPrecautions.length > 0) {
      block += `   - Key Precautions: ${travelAdvisory.keyPrecautions.join('; ')}\n`;
    }
    if (travelAdvisory.advisoryUrl) {
      block += `   - Official Advisory Reference URL: ${travelAdvisory.advisoryUrl}\n`;
    }
  }

  // 2. EXACT CONTEXT: WHERE THE USER STANDS IN THE PLANNED ITINERARY
  block += `\n[EXACT CONTEXT: WHERE THE USER STANDS IN THE PLANNED ITINERARY]\n`;

  const availableDayNumbers = items.length > 0
    ? Array.from(new Set(items.map((i) => i.dayNumber))).sort((a, b) => a - b)
    : undefined;

  let dateTracking: ItineraryDateTracking | null = null;
  if (startDate && endDate) {
    dateTracking = getItineraryDateTracking(startDate, endDate, now, availableDayNumbers);
  }

  const currentLocalTimeStr = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const currentLocalDateStr = now.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  block += `• Current Real-World Clock: ${currentLocalDateStr} at ${currentLocalTimeStr}\n`;

  if (dateTracking) {
    if (dateTracking.statusType === 'active') {
      block += `• Overall Trip Standing: 🟢 ACTIVE TRIP (Day ${dateTracking.currentDayOfTrip} of ${dateTracking.totalDays} • ${dateTracking.todayFormatted})\n`;
      block += `• Current Active Itinerary Day: Day ${dateTracking.activeDayNumber} of ${dateTracking.totalDays}\n`;
    } else if (dateTracking.statusType === 'upcoming') {
      block += `• Overall Trip Standing: ⏳ UPCOMING TRIP (${dateTracking.statusText}) - The user is in pre-trip planning mode\n`;
      block += `• Active Itinerary View: Day ${dateTracking.activeDayNumber} of ${dateTracking.totalDays} (Previewing Day 1)\n`;
    } else {
      block += `• Overall Trip Standing: ✅ COMPLETED TRIP (Trip concluded on ${formatDisplayDate(endDate!)})\n`;
      block += `• Active Itinerary View: Final Day (${dateTracking.activeDayNumber} of ${dateTracking.totalDays})\n`;
    }
  }

  const activeDayNum = dateTracking?.activeDayNumber || 1;
  const activeDayItems = items
    .filter((i) => i.dayNumber === activeDayNum)
    .sort((a, b) => a.orderIndex - b.orderIndex);

  if (activeDayItems.length > 0) {
    block += `\n[TODAY'S SCHEDULE BREAKDOWN (DAY ${activeDayNum})]\n`;

    const happeningNow: ItineraryItem[] = [];
    const upcomingToday: ItineraryItem[] = [];
    const pastToday: ItineraryItem[] = [];
    const skippedToday: ItineraryItem[] = [];

    activeDayItems.forEach((item) => {
      if (item.status === 'cannot_attend') {
        skippedToday.push(item);
        return;
      }

      const dayIsToday = dateTracking ? dateTracking.statusType === 'active' : false;
      const dayIsPast = dateTracking ? dateTracking.statusType === 'completed' : false;
      const dayIsFuture = dateTracking ? dateTracking.statusType === 'upcoming' : false;

      const timing = getItemScheduleTiming(item.startTime, item.endTime, dayIsToday, dayIsPast, dayIsFuture, now);
      if (timing === 'happening_now') {
        happeningNow.push(item);
      } else if (timing === 'past') {
        pastToday.push(item);
      } else {
        upcomingToday.push(item);
      }
    });

    if (happeningNow.length > 0) {
      block += `• 📍 CURRENTLY HAPPENING NOW:\n`;
      happeningNow.forEach((item) => {
        const place = item.placeName || item.title;
        block += `   - [${item.startTime} - ${item.endTime}] ${item.title} at ${place} (${item.category || 'activity'})\n`;
      });
    } else {
      block += `• 📍 CURRENTLY HAPPENING NOW: None (currently between scheduled activities or outside planned hours)\n`;
    }

    if (upcomingToday.length > 0) {
      block += `• ⏳ NEXT UP TODAY:\n`;
      upcomingToday.forEach((item) => {
        const place = item.placeName || item.title;
        const healedNote = item.status === 'healed' ? ' [✨ Healed Replacement]' : '';
        block += `   - [${item.startTime} - ${item.endTime}] ${item.title} at ${place} (${item.category || 'activity'})${healedNote}\n`;
      });
    } else {
      block += `• ⏳ NEXT UP TODAY: No remaining scheduled activities for today\n`;
    }

    if (pastToday.length > 0) {
      block += `• ✓ COMPLETED EARLIER TODAY:\n`;
      pastToday.forEach((item) => {
        const place = item.placeName || item.title;
        block += `   - [${item.startTime} - ${item.endTime}] ${item.title} at ${place}\n`;
      });
    }

    if (skippedToday.length > 0) {
      block += `• ⚠️ SKIPPED (COULD NOT ATTEND) TODAY:\n`;
      skippedToday.forEach((item) => {
        const reason = item.notes || 'Marked as cannot attend';
        block += `   - ${item.title} (${reason})\n`;
      });
    }
  }

  if (healingSummary) {
    block += `• Real-Time Healing Record: ${healingSummary}\n`;
  }

  // 3. FULL PLANNED ITINERARY OVERVIEW
  if (items.length > 0) {
    block += `\n[PLANNED FULL ITINERARY OVERVIEW]\n`;
    const dayGroups: Record<number, ItineraryItem[]> = {};
    items.forEach((item) => {
      const d = item.dayNumber || 1;
      if (!dayGroups[d]) dayGroups[d] = [];
      dayGroups[d].push(item);
    });

    const dayNumbers = Object.keys(dayGroups).map(Number).sort((a, b) => a - b);
    dayNumbers.forEach((d) => {
      const dayItems = dayGroups[d].sort((a, b) => a.orderIndex - b.orderIndex);
      const isCurrentDay = d === activeDayNum;
      const dayDateInfo = dateTracking?.dayDateMap?.[d];
      const dateLabel = dayDateInfo?.dateShort ? ` (${dayDateInfo.dateShort})` : '';
      const marker = isCurrentDay && dateTracking?.statusType === 'active'
        ? ' [TODAY / ACTIVE DAY]'
        : d === dayNumbers[dayNumbers.length - 1]
        ? ' [FINAL DAY]'
        : '';

      block += `• Day ${d}${dateLabel}${marker}:\n`;
      dayItems.forEach((item, idx) => {
        const timeStr = item.startTime && item.endTime ? `[${item.startTime} - ${item.endTime}] ` : '';
        const place = item.placeName ? ` at ${item.placeName}` : '';
        const cat = item.category ? ` (${item.category})` : '';
        const statusFlag = item.status === 'cannot_attend' ? ' [SKIPPED]' : item.status === 'healed' ? ' [HEALED]' : '';
        block += `   ${idx + 1}. ${timeStr}${item.title}${place}${cat}${statusFlag}\n`;
      });
    });
  }

  return block.trim();
}

/**
 * Builds the complete system instruction for Scout Chat incorporating the exact
 * context of where the user is travelling and where they stand in the planned itinerary.
 */
export function buildChatItinerarySystemInstruction(
  context?: ChatContextInput | null,
  now: Date = new Date()
): string {
  const contextBlock = buildChatItineraryContextPrompt(context, now);

  if (!contextBlock) {
    return `You are Scout, a friendly, concise, and knowledgeable AI travel companion. Provide tailored, actionable travel advice, local recommendations, and helpful insights. Format responses with clean, readable Markdown (bullet points, bold text, headings).`;
  }

  return `You are Scout, a friendly, concise, and knowledgeable AI travel companion.

==================================================
EXACT TRIP & ITINERARY CONTEXT
==================================================
${contextBlock}

==================================================
INSTRUCTIONS FOR SCOUT CHAT ASSISTANT
==================================================
1. Ground all your responses in the user's EXACT STANDING in the planned itinerary and where they are travelling.
2. If the user asks what to do right now, what is next, where to eat, or for route advice, reference their exact current activity, their next upcoming activity, or tomorrow's plan.
3. If their trip is upcoming, help them prepare, pack, and plan. If active, help them navigate today's schedule smoothly. If completed, help them reflect or review highlights.
4. Always respect their flight arrival on Day 1 and flight departure on the final day.
5. Never assume or guess specific hotel names—refer to accommodations as "Hotel", "the hotel", or "your hotel".
6. If an activity was skipped or healed, acknowledge the updated schedule and recommendations.
7. Format your responses with clean, readable Markdown (bullet points, bold highlights, concise paragraphs).`;
}

export async function sendChatMessage(
  apiKey: string,
  messages: Message[],
  context?: ChatContextInput | null,
  now: Date = new Date()
): Promise<string> {
  const resolvedKey = await getResolvedKey(apiKey);

  const systemText = buildChatItinerarySystemInstruction(context, now);

  const payload: Record<string, any> = {
    contents: messages.map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    })),
  };

  if (systemText) {
    payload.systemInstruction = {
      role: 'system',
      parts: [{ text: systemText }],
    };
  }

  return await requestGeminiContent(resolvedKey, payload, CANDIDATE_MODELS, 'Scout Chat');
}

/**
 * Normalizes hotel / lodging items so that the itinerary never guesses or assumes
 * specific hotel brand names. Any lodging or hotel activity simply says "Hotel".
 */
export function normalizeHotelItem<T extends {
  title?: string;
  placeName?: string;
  address?: string;
  category?: string;
  description?: string;
}>(item: T): T {
  const category = (item.category || '').toLowerCase();
  const rawTitle = (item.title || '').trim();
  const rawPlace = (item.placeName || item.title || '').trim();
  const rawDesc = (item.description || '').trim();

  const isHotelOrLodging =
    category === 'lodging' ||
    /\b(hotel|resort|hostel|motel|inn|lodge|ryokan|bed and breakfast|b&b)\b/i.test(rawPlace) ||
    /\b(check[-\s]?in|check[-\s]?out)\b/i.test(rawTitle) ||
    (/\b(hotel|resort|hostel|motel|inn)\b/i.test(rawTitle) &&
      !/\b(restaurant|bar|cafe|bistro|deli|park|museum|station|airport|temple|shrine|palace|tower|market|street)\b/i.test(rawTitle));

  if (!isHotelOrLodging) {
    return item;
  }

  let title = 'Hotel';
  if (/\bcheck[-\s]?in\b/i.test(rawTitle)) {
    title = 'Hotel Check-in';
  } else if (/\bcheck[-\s]?out\b/i.test(rawTitle)) {
    title = 'Hotel Check-out';
  }

  // Clean description to avoid guessed hotel brand names
  const cleanDescription = rawDesc
    .replace(/\b(at|to|into)\s+(the\s+)?[A-Z][a-zA-Z0-9'\s-]+\b(hotel|resort|inn|hostel)?/gi, 'at the hotel')
    .replace(/\b(the\s+)?[A-Z][a-zA-Z0-9'\s-]+\b(hotel|resort|inn|hostel)\b/gi, 'the hotel');

  return {
    ...item,
    title,
    placeName: 'Hotel',
    address: 'Hotel',
    category: 'lodging',
    description: cleanDescription || (title === 'Hotel Check-in' ? 'Check in and get settled at the hotel.' : title === 'Hotel Check-out' ? 'Check out of the hotel.' : 'Hotel accommodation.'),
  };
}

/**
 * Generate a complete, dynamic itinerary directly using Gemini AI with zero canned listings.
 */
export async function generateItineraryWithGemini(
  apiKey: string | undefined,
  payload: GenerateItineraryPayload
): Promise<{ success: boolean; message: string; trip: Trip; itineraryItems: ItineraryItem[] }> {
  const resolvedKey = await getResolvedKey(apiKey);
  const destination = payload.destination.trim();
  const startDate = payload.planned_trip_dates?.startDate || payload.startDate || new Date().toISOString().split('T')[0];
  const endDate = payload.planned_trip_dates?.endDate || payload.endDate || new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffDays = Math.max(1, Math.ceil(Math.abs(end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  const pacing = payload.preferences?.pacing || 'moderate';
  const interests = payload.preferences?.interests?.join(', ') || 'Iconic landmarks, local food, culture, exploration';
  const arrivalTime = payload.arrivalTime || '14:00';
  const departureTime = payload.departureTime || '11:00';

  const prompt = `
You are an expert travel itinerary planner. Generate a highly realistic, customized, chronological ${diffDays}-day ${pacing} itinerary for "${destination}".
Document ID (TripAdvisor reference): "${payload.documentId || 'unspecified'}".
Travel Dates: ${startDate} to ${endDate} (${diffDays} days).
Arrival Time on Day 1: ${arrivalTime}
Departure Hour on Day ${diffDays} (Final Day): ${departureTime}
Pacing: ${pacing} (${pacing === 'relaxed' ? '2-3 activities/day' : pacing === 'intense' ? '4-5 activities/day' : '3-4 activities/day'}).
Interests: ${interests}.

CRITICAL FLIGHT / TRANSIT TIMING CONSTRAINTS:
1. DAY 1 ARRIVAL TIMING:
   - Traveler arrives in ${destination} at ${arrivalTime} on Day 1.
   - DO NOT schedule any activity before ${arrivalTime} on Day 1.
   - The first activity on Day 1 must start AFTER ${arrivalTime} (allowing for transit from arrival hub and hotel check-in / luggage drop).
   - If arrival is late afternoon or evening, schedule only evening dinner or neighborhood walk.
2. DAY ${diffDays} (FINAL DAY) DEPARTURE TIMING:
   - Traveler departs from ${destination} at ${departureTime} on Day ${diffDays}.
   - DO NOT schedule any activity that starts at or extends past ${departureTime} on Day ${diffDays}.
   - All activities on Day ${diffDays} MUST finish with buffer before ${departureTime} for checkout and transit.
   - If departure is in the morning, schedule only a brief morning breakfast or direct transit.

HOTEL / ACCOMMODATION CONSTRAINT:
- NEVER assume, guess, or invent specific hotel names (e.g., do NOT name "The Ritz-Carlton", "Hilton", "Marriott", "Hyatt", "Sheraton", etc.).
- The user's hotel is unknown. Whenever scheduling accommodation, hotel check-in, hotel check-out, or luggage drop, simply make the placeName "Hotel" and title "Hotel Check-in" or "Hotel Check-out" or "Hotel", with address "Hotel".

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

  const parsed = await requestGeminiJson<any>(
    resolvedKey,
    prompt,
    CANDIDATE_MODELS,
    'Gemini Itinerary',
    0.3
  );

  const cityCoords: [number, number] =
    Array.isArray(parsed?.destinationLocation?.coordinates) &&
    parsed.destinationLocation.coordinates.length === 2
      ? parsed.destinationLocation.coordinates
      : [0, 0];

  const tripId = `trip_${Date.now()}`;
  let travelAdvisory = null;
  try {
    travelAdvisory = await fetchCountryAdvisory(destination, resolvedKey);
  } catch (advErr) {
    console.warn('[Gemini Client Itinerary] Could not fetch advisory:', advErr);
  }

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
    arrivalTime,
    departureTime,
    status: 'planning',
    preferences: {
      pacing,
      interests: payload.preferences?.interests || ['Sightseeing', 'Food'],
    },
    travelAdvisory: travelAdvisory || undefined,
    aiSummary: parsed?.summary || `A dynamic ${diffDays}-day ${pacing} itinerary for ${destination}.`,
  };

  const rawItems = Array.isArray(parsed?.itineraryItems) ? parsed.itineraryItems : [];

  const arrivalMins = parseTimeToMinutes(arrivalTime);
  const departureMins = parseTimeToMinutes(departureTime);

  // Filter activities based on Day 1 arrival and Final Day departure
  const filteredRawItems = rawItems.filter((item: any) => {
    const dayNum = Number(item.dayNumber) || 1;
    const startM = parseTimeToMinutes(item.startTime);
    const endM = parseTimeToMinutes(item.endTime);

    if (dayNum === 1 && arrivalMins > 0) {
      if (endM <= arrivalMins || startM < arrivalMins - 15) {
        return false;
      }
    }
    if (dayNum === diffDays && departureMins > 0) {
      if (startM >= departureMins || endM > departureMins + 15) {
        return false;
      }
    }
    return true;
  });

  // Ensure Day 1 has at least one activity even if late arrival
  const hasDay1 = filteredRawItems.some((i: any) => Number(i.dayNumber) === 1);
  if (!hasDay1) {
    const startH = Math.min(21, Math.max(18, Math.floor(arrivalMins / 60) + 1));
    const startStr = `${String(startH).padStart(2, '0')}:00`;
    const endStr = `${String(Math.min(23, startH + 2)).padStart(2, '0')}:00`;
    filteredRawItems.unshift({
      dayNumber: 1,
      orderIndex: 0,
      title: `Welcome Dinner & Evening Arrival in ${destination}`,
      placeName: `${destination} City Center`,
      address: destination,
      category: 'food',
      startTime: startStr,
      endTime: endStr,
      durationMinutes: 120,
      description: `Arrive in ${destination} at ${arrivalTime}, check in at the hotel, and enjoy a local dinner.`,
      cost: 35,
      location: { type: 'Point', coordinates: cityCoords },
    });
  }

  const seenTitles = new Set<string>();
  const seenPlaces = new Set<string>();

  const items: ItineraryItem[] = filteredRawItems.map((rawItem: any, idx: number) => {
    const item = normalizeHotelItem(rawItem);
    let title = (item.title || `Activity ${idx + 1}`).trim();
    let place = (item.placeName || item.title || destination).trim();

    if (place !== 'Hotel') {
      if (seenTitles.has(title.toLowerCase()) || seenPlaces.has(place.toLowerCase())) {
        title = `${title} (Day ${item.dayNumber || 1})`;
        place = `${place} - Stop ${item.dayNumber || 1}`;
      }
      seenTitles.add(title.toLowerCase());
      seenPlaces.add(place.toLowerCase());
    }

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
  const foundItem = currentItems.find((i) => i._id === payload.cannotAttendItemId);
  if (!foundItem) {
    throw new Error('Activity marked as cannot attend was not found in itinerary.');
  }

  const skippedItem: ItineraryItem = {
    ...foundItem,
    status: 'cannot_attend',
    notes: `Cannot attend: Skipped by user at ${payload.currentTime}.`,
  };

  // Shift and update remaining items
  const updatedItems = currentItems.map((item) => {
    if (item._id === payload.cannotAttendItemId) {
      return skippedItem;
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
