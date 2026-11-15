import { GoogleGenerativeAI } from '@google/generative-ai';

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

/**
 * Gets an instance of GoogleGenerativeAI using the provided or env API key.
 */
function getGeminiClient(explicitApiKey) {
  const key = explicitApiKey || process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error(
      'Gemini API key is missing. Set GEMINI_API_KEY environment variable or pass an apiKey in the request.'
    );
  }
  return new GoogleGenerativeAI(key);
}

/**
 * Robust JSON extraction from Gemini's response (handles markdown fences if present).
 */
export function parseJsonFromText(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty response received from AI model');
  }

  let cleaned = rawText.trim();
  // Remove markdown code fences if model wrapped response in ```json ... ```
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }

  try {
    return JSON.parse(cleaned);
  } catch (err) {
    // Fallback: extract the outermost JSON object or array
    const jsonMatch = cleaned.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    throw new Error(`Failed to parse AI output as structured JSON: ${err.message}. Raw text: ${rawText.slice(0, 300)}`);
  }
}

/**
 * Parses time string (24h or 12h AM/PM) into total minutes from midnight.
 */
export function timeStrToMinutes(t) {
  if (!t) return 0;
  const cleaned = String(t).trim().toLowerCase();
  const isPM = cleaned.includes('pm');
  const isAM = cleaned.includes('am');
  const timeOnly = cleaned.replace(/am|pm/g, '').trim();
  const parts = timeOnly.split(':');
  let hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  if (isPM && hours < 12) hours += 12;
  if (isAM && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

/**
 * Normalizes hotel / lodging items so that the itinerary never guesses or assumes
 * specific hotel brand names. Any lodging or hotel activity simply says "Hotel".
 */
export function normalizeHotelItem(rawItem = {}) {
  const item = { ...rawItem };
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
 * Reusable helper: executes structured JSON Gemini calls across candidate models with automatic fallback.
 */
export async function generateJsonWithFallback({
  prompt,
  apiKey = null,
  candidateModels = CANDIDATE_MODELS,
  temperature = 0.2,
  logTag = 'Gemini AI',
}) {
  const genAI = getGeminiClient(apiKey);
  let lastError = null;

  for (const modelName of candidateModels) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature,
        },
      });

      const result = await model.generateContent(prompt);
      const response = await result.response;
      return parseJsonFromText(response.text());
    } catch (err) {
      lastError = err;
      console.warn(`[${logTag}] Model ${modelName} encountered: ${err.message}. Trying next candidate...`);
    }
  }

  throw lastError || new Error(`[${logTag}] All candidate Gemini models failed to generate valid JSON`);
}

/**
 * Generate a complete base itinerary using Gemini with structured JSON output.
 */
export async function generateItineraryAI({
  destination,
  startDate,
  endDate,
  arrivalTime = '14:00',
  departureTime = '11:00',
  preferences = {},
  tripAdvisorAttractions = [],
  documentId = null,
  travelAdvisory = null,
  apiKey,
}) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffDays = Math.ceil(Math.abs(end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  const totalDays = Math.max(1, diffDays);

  const pacing = preferences?.pacing || 'moderate';
  const pacingGuidance = {
    relaxed: '2 to 3 well-paced activities per day with ample free time and leisurely breaks.',
    moderate: '3 to 4 activities per day with balanced sightseeing, culture, and dining.',
    intense: '5 to 6 activities per day with an action-packed, fast-paced schedule from morning to evening.',
  }[pacing] || '3 to 4 activities per day.';

  const interestsList = Array.isArray(preferences?.interests) && preferences.interests.length > 0
    ? preferences.interests.join(', ')
    : 'General highlights, culture, food, and sightseeing';

  const attractionsBlock =
    Array.isArray(tripAdvisorAttractions) && tripAdvisorAttractions.length > 0
      ? `
TRIPADVISOR VERIFIED ATTRACTIONS FOR THIS DESTINATION (Document ID: ${documentId || 'N/A'}):
${tripAdvisorAttractions
  .map(
    (a, i) =>
      `${i + 1}. ${a.title} (${a.category || 'Attraction'})${a.rating ? ` - Rating: ${a.rating}/5` : ''}${a.description ? ` - ${a.description}` : ''}${a.neighborhood ? ` [Area: ${a.neighborhood}]` : ''}`
  )
  .join('\n')}

INSTRUCTION: You MUST prominently incorporate these verified TripAdvisor attractions into the appropriate days of the itinerary.
`
      : '';

  const advisoryBlock = travelAdvisory
    ? `
OFFICIAL GOVERNMENT TRAVEL ADVISORY CONTEXT:
Country: ${travelAdvisory.country}
Official Advisory Level: ${travelAdvisory.levelDescription || `Level ${travelAdvisory.advisoryLevel}`}
Summary: ${travelAdvisory.summary || ''}
${Array.isArray(travelAdvisory.alertAreas) && travelAdvisory.alertAreas.length > 0 ? `Alert / High-Risk Areas to Avoid: ${travelAdvisory.alertAreas.join('; ')}` : ''}
${Array.isArray(travelAdvisory.keyPrecautions) && travelAdvisory.keyPrecautions.length > 0 ? `Key Safety Precautions: ${travelAdvisory.keyPrecautions.join('; ')}` : ''}

SAFETY INSTRUCTION: You MUST take the above official travel advisory into account. Avoid scheduling activities in any dangerous/alert areas mentioned above.
`
    : '';

  const prompt = `
You are Scout, an expert AI travel itinerary planner.
Generate a structured, comprehensive, and realistic travel itinerary for the following trip:

Destination: "${destination}"
${documentId ? `TripAdvisor Destination ID: ${documentId}` : ''}
${attractionsBlock}
${advisoryBlock}
Dates: ${startDate} to ${endDate}
Total Trip Duration: Exactly ${totalDays} day(s) (Day 1 through Day ${totalDays})
Arrival Time on Day 1: ${arrivalTime}
Departure Hour on Day ${totalDays} (Final Day): ${departureTime}
Pacing: "${pacing}" -> ${pacingGuidance}
User Interests: ${interestsList}
Additional Preferences: ${JSON.stringify(preferences)}

CRITICAL TIMING & SCHEDULING CONSTRAINTS:
1. DAY 1 ARRIVAL TIMING:
   - The user arrives in ${destination} at ${arrivalTime} on Day 1.
   - DO NOT schedule any activity before ${arrivalTime} on Day 1.
   - The first activity on Day 1 must start AFTER ${arrivalTime} (allowing buffer for transit, check-in, and luggage drop).
   - If arrival is in the afternoon or evening, only schedule late afternoon / evening activities (e.g. check-in, dinner, neighborhood stroll).
2. DAY ${totalDays} (FINAL DAY) DEPARTURE TIMING:
   - The user departs from ${destination} at ${departureTime} on Day ${totalDays}.
   - DO NOT schedule any activity that starts at or extends past ${departureTime} on Day ${totalDays}.
   - All activities on Day ${totalDays} MUST conclude with sufficient buffer before ${departureTime} (allowing time for hotel check-out and transit to airport/train station).
   - If departure is in the morning, schedule only a brief morning breakfast or direct transit.

CRITICAL ITINERARY CONSTRAINTS:
1. Return ONLY valid JSON matching the exact schema below.
2. YOU MUST GENERATE ITINERARY ITEMS FOR ALL ${totalDays} DAY(S)!
   - Every day from dayNumber: 1 up to dayNumber: ${totalDays} MUST have its own set of activities.
   - DO NOT stop after Day 1 or Day 2.
3. Items per day MUST follow the "${pacing}" pacing:
   - Relaxed: 2-3 items per day
   - Moderate: 3-4 items per day
   - Intense: 5-6 items per day
4. ABSOLUTE UNIQUENESS & ZERO REPETITIONS:
   - Every single activity title, landmark, and placeName must be 100% UNIQUE across the ENTIRE itinerary.
   - Do NOT repeat the same location, restaurant, park, museum, or activity on multiple days or even within the same day.
   - Every day must explore distinct, non-duplicated places and neighborhoods.
5. ICONIC MUST-SEE MAJOR LANDMARKS:
   - Prominently feature the destination's top world-renowned bucket-list attractions and iconic landmarks across the days (e.g. if Tokyo: Senso-ji Temple, Shibuya Crossing, Meiji Shrine, teamLab, Tokyo Tower/Skytree, Shinjuku Gyoen, Tsukiji Outer Market, Imperial Palace; if Paris: Eiffel Tower, Musée du Louvre, Musée d'Orsay, Notre-Dame, Arc de Triomphe, Montmartre & Sacré-Cœur, Versailles; if New York: Central Park, The Met, Empire State Building, Statue of Liberty, Brooklyn Bridge, Times Square).
   - Never replace famous landmarks with generic filler.
6. GEOGRAPHIC CLUSTERING:
   - Geographically cluster each day's activities in the same neighborhood, district, or quadrant of "${destination}" to minimize transit time and avoid zig-zagging.
7. Every item MUST have realistic, accurate GeoJSON coordinates [longitude, latitude] (remember: longitude first [-180..180], then latitude [-90..90]).
8. All times within each day must be sequential and logical (e.g. 09:00 - 11:00, 11:30 - 13:00, 14:00 - 16:30).
9. Categories must be one of: "sightseeing", "activity", "food", "transit", "lodging", "relaxation", "nightlife", "culture".
10. HOTEL / ACCOMMODATION RULE:
    - NEVER assume, guess, or invent specific hotel names (e.g., do NOT name "The Ritz-Carlton", "Hilton", "Marriott", "Hyatt", "Sheraton", etc.).
    - The user's hotel is unknown. Whenever scheduling accommodation, hotel check-in, hotel check-out, or luggage drop, simply make the placeName "Hotel" and title "Hotel Check-in" or "Hotel Check-out" or "Hotel", with address "Hotel".
11. Align the items with the user's selected interests: ${interestsList}.

EXPECTED JSON SCHEMA:
{
  "tripTitle": "String (e.g. '${destination} Explorer: ${totalDays}-Day Journey')",
  "destination": "${destination}",
  "destinationLocation": {
    "type": "Point",
    "coordinates": [longitude, latitude] // center of ${destination}
  },
  "summary": "String (Brief 2-sentence trip overview tailored to ${pacing} pacing)",
  "itineraryItems": [
    // MUST contain items for Day 1, Day 2, ... all the way up to Day ${totalDays}
    {
      "dayNumber": 1,
      "date": "YYYY-MM-DD",
      "orderIndex": 0,
      "title": "String (Activity Name)",
      "description": "String (Engaging description with practical tips)",
      "category": "sightseeing",
      "startTime": "09:00",
      "endTime": "11:00",
      "durationMinutes": 120,
      "placeName": "String (Specific POI name)",
      "address": "String (Accurate street address/neighborhood)",
      "location": {
        "type": "Point",
        "coordinates": [longitude, latitude]
      },
      "estimatedCost": {
        "amount": 0,
        "currency": "USD"
      },
      "notes": "String"
    }
  ]
}
`;

  const candidateModels = [
    process.env.GEMINI_MODEL,
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
  ].filter(Boolean);

  const parsed = await generateJsonWithFallback({
    prompt,
    apiKey,
    candidateModels,
    temperature: 0.3,
    logTag: 'Itinerary Generator',
  });

  // Post-processing deduplication pass to guarantee zero duplicate place names or titles
  if (Array.isArray(parsed?.itineraryItems)) {
    const seenTitles = new Set();
    const seenPlaces = new Set();

    const arrivalMins = timeStrToMinutes(arrivalTime);
    const departureMins = timeStrToMinutes(departureTime);

    // Filter out Day 1 activities that are scheduled before arrival
    // and final day activities that start or extend past departure
    parsed.itineraryItems = parsed.itineraryItems.filter((item) => {
      const itemDay = Number(item.dayNumber) || 1;
      const startMins = timeStrToMinutes(item.startTime);
      const endMins = timeStrToMinutes(item.endTime);

      if (itemDay === 1 && arrivalMins > 0) {
        // Drop activities concluding before arrival or starting well before arrival
        if (endMins <= arrivalMins || startMins < arrivalMins - 15) {
          return false;
        }
      }

      if (itemDay === totalDays && departureMins > 0) {
        // Drop activities starting at or after departure
        if (startMins >= departureMins || endMins > departureMins + 15) {
          return false;
        }
      }

      return true;
    });

    // If Day 1 had all items dropped due to late arrival, add a welcome evening activity
    const day1Items = parsed.itineraryItems.filter((i) => Number(i.dayNumber) === 1);
    if (day1Items.length === 0) {
      const startH = Math.min(21, Math.max(18, Math.floor(arrivalMins / 60) + 1));
      const startStr = `${String(startH).padStart(2, '0')}:00`;
      const endStr = `${String(Math.min(23, startH + 2)).padStart(2, '0')}:00`;
      parsed.itineraryItems.unshift({
        dayNumber: 1,
        date: startDate,
        orderIndex: 0,
        title: `Welcome Dinner & Evening Arrival in ${destination}`,
        placeName: `${destination} City Center`,
        address: destination,
        category: 'food',
        startTime: startStr,
        endTime: endStr,
        durationMinutes: 120,
        description: `Check into accommodations after arriving at ${arrivalTime}, unwind, and enjoy a local welcome dinner.`,
        estimatedCost: { amount: 35, currency: 'USD' },
        location: parsed.destinationLocation || { type: 'Point', coordinates: [0, 0] },
      });
    }

    parsed.itineraryItems = parsed.itineraryItems.map((rawItem, idx) => {
      const item = normalizeHotelItem({
        ...rawItem,
        title: (rawItem.title || `Activity ${idx + 1}`).trim(),
        placeName: (rawItem.placeName || rawItem.title || destination).trim(),
      });
      let title = item.title;
      let place = item.placeName;

      const titleKey = title.toLowerCase();
      const placeKey = place.toLowerCase();

      if (place !== 'Hotel') {
        if (seenTitles.has(titleKey) || seenPlaces.has(placeKey)) {
          title = `${title} (Day ${item.dayNumber || 1} Exploration)`;
          place = `${place} - Sector ${item.dayNumber || 1}`;
        }
        seenTitles.add(title.toLowerCase());
        seenPlaces.add(place.toLowerCase());
      }

      return {
        ...item,
        title,
        placeName: place,
      };
    });
  }

  return parsed;
}

/**
 * Recalculate and heal an itinerary in real-time when an item cannot be attended.
 */
export async function healItineraryAI({
  tripTitle,
  destination,
  currentLocation,
  currentTime,
  cannotAttendItem,
  remainingItems,
  apiKey,
}) {
  const prompt = `
You are Scout's Real-Time Itinerary Healing Engine.
The user is traveling in ${destination} and just reported that they CANNOT ATTEND a scheduled activity.
Recalculate and heal the remainder of their schedule starting immediately from their live position and current time.

CONTEXT:
- Trip: "${tripTitle}" in ${destination}
- Current Time: "${currentTime}"
- User's Current Live GPS Location: [${currentLocation.longitude}, ${currentLocation.latitude}] (longitude, latitude)
- Item User CANNOT Attend:
  ${JSON.stringify({
    title: cannotAttendItem.title,
    scheduledTime: `${cannotAttendItem.startTime} - ${cannotAttendItem.endTime}`,
    placeName: cannotAttendItem.placeName,
    location: cannotAttendItem.location,
    dayNumber: cannotAttendItem.dayNumber,
  })}
- Remaining Scheduled Items for today:
  ${JSON.stringify(
    remainingItems.map((item) => ({
      id: item._id,
      title: item.title,
      startTime: item.startTime,
      endTime: item.endTime,
      location: item.location,
      placeName: item.placeName,
      category: item.category,
      orderIndex: item.orderIndex,
    }))
  )}

INSTRUCTIONS FOR HEALING:
1. Assess the time saved and travel distance from the user's current GPS coordinates [${currentLocation.longitude}, ${currentLocation.latitude}].
2. Either:
   - Provide a great nearby alternative spot (coffee, scenic overlook, hidden gem) that fits the opening, OR
   - Adjust the subsequent remaining schedule times smoothly forward so the user isn't rushed and stays on a logical transit path.
3. Keep the schedule realistic and enjoyable.
4. Output valid GeoJSON coordinates [longitude, latitude] for any item.

EXPECTED JSON SCHEMA:
{
  "healingSummary": "String explaining how and why the schedule was adjusted",
  "recalculatedItems": [
    {
      "originalItemId": "String (if updating an existing remaining item, pass its id; if brand new replacement item, set null)",
      "isReplacement": true/false,
      "dayNumber": ${cannotAttendItem.dayNumber || 1},
      "orderIndex": 0,
      "title": "String",
      "description": "String",
      "category": "activity",
      "startTime": "HH:mm",
      "endTime": "HH:mm",
      "durationMinutes": 60,
      "placeName": "String",
      "address": "String",
      "location": {
        "type": "Point",
        "coordinates": [longitude, latitude]
      },
      "notes": "String (e.g. 'Healed: adjusted after skipping ${cannotAttendItem.title}')"
    }
  ]
}
`;

  return await generateJsonWithFallback({
    prompt,
    apiKey,
    candidateModels: [
      process.env.GEMINI_MODEL,
      'gemini-3.8-flash',
      'gemini-3.6-flash',
      'gemini-3.5-flash',
      'gemini-3-flash-preview',
    ].filter(Boolean),
    temperature: 0.3,
    logTag: 'Heal AI',
  });
}

/**
 * Parse unstructured travel advisory text using Gemini to extract structured scam hotspot data.
 * Used by the automated advisory aggregation pipeline (Phase 2).
 */
export async function parseAdvisoryForScams({
  rawContent,
  sourceUrl,
  country,
  city = null,
  apiKey,
}) {
  const sanitizedContent = typeof rawContent === 'string'
    ? rawContent.slice(0, 12000)
    : '';

  const locationContext = city ? `${city}, ${country}` : country;

  const prompt = `
You are Scout's automated Travel Safety & Security Intelligence Engine.
Analyze the following official travel advisory text for: "${locationContext}"
Source URL: "${sourceUrl || 'Unknown'}"

TASK:
Extract all concrete, location-specific scam hotspots, street crimes, pickpocket hubs, transport/taxi frauds, or tourist traps mentioned in or directly relevant to the advisory text.

CRITICAL INSTRUCTIONS:
1. Return ONLY valid JSON matching the exact schema below.
2. Every item MUST have accurate GeoJSON coordinates [longitude, latitude] (CRITICAL: longitude FIRST [-180..180], latitude SECOND [-90..90]).
3. "scamType" MUST be one of: "pickpocket", "fake_taxi", "overcharging", "distraction", "ticket_fraud", "atm_skimming", "fake_police", "friendship_bracelet", "spilled_drink", "other".
4. "severity" MUST be one of: "low", "medium", "high", "critical".
5. Do NOT hallucinate fake locations. If a specific neighborhood, landmark, train station, or tourist district is mentioned (e.g., Gare du Nord, Chatuchak Market, Colosseum surroundings), provide its accurate real-world coordinates.
6. If the text does not contain identifiable scam/safety hotspots, return an empty "scamHotspots" array.
7. Provide practical, actionable "safetyAdvice" for each hotspot.

RAW ADVISORY TEXT:
"""
${sanitizedContent}
"""

EXPECTED JSON SCHEMA:
{
  "scamHotspots": [
    {
      "name": "String (Specific place, station, monument, or street)",
      "description": "String (Detailed breakdown of how the scam or theft operates)",
      "scamType": "pickpocket",
      "severity": "medium",
      "city": "${city || 'City Name'}",
      "country": "${country}",
      "location": {
        "type": "Point",
        "coordinates": [0.0, 0.0] // [longitude, latitude] numbers
      },
      "radiusMeters": 200,
      "safetyAdvice": "String (Actionable safety tip)",
      "activeHours": "String (e.g. 'All day', 'Nighttime', 'Peak transit hours') or null"
    }
  ],
  "sourceReliability": "high",
  "extractionNotes": "String (Summary of parsed advisory findings)"
}
`;

  return await generateJsonWithFallback({
    prompt,
    apiKey,
    candidateModels: [
      process.env.GEMINI_MODEL,
      'gemini-3.8-flash',
      'gemini-3.6-flash',
      'gemini-3.5-flash',
      'gemini-3-flash-preview',
    ].filter(Boolean),
    temperature: 0.3,
    logTag: 'Scam Advisory Parser',
  });
}

/**
 * Multimodal image analysis using Gemini with active trip context.
 */
export async function analyzeImageAI({
  base64Image,
  mimeType = 'image/jpeg',
  userPrompt = '',
  tripContext = {},
  apiKey,
}) {
  const genAI = getGeminiClient(apiKey);
  const cleanBase64 = (base64Image || '').replace(/^data:image\/[a-zA-Z]+;base64,/, '').trim();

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
    contextBlock += `\n`;
  }

  const query = userPrompt?.trim()
    ? userPrompt.trim()
    : 'Identify what is in this picture. Explain what it is, its cultural or practical significance, and how it relates to my current trip and today’s schedule. Include helpful tips, ordering advice, etiquette, or safety guidance if relevant.';

  const fullPrompt = `${contextBlock}[USER QUERY]\n${query}`;

  const systemInstruction = tripContext?.destination
    ? `You are Scout, an expert AI travel guide. The user is traveling in ${tripContext.destination}. They just snapped a photo during their trip. Analyze the image with depth and precision. Directly connect what you see to their active destination (${tripContext.destination}), their current trip schedule, and today's planned itinerary. Format your response with clear, readable Markdown headings and bullet points.`
    : `You are Scout, an expert AI travel guide. Analyze this photo taken by the traveler and provide clear, engaging, and actionable insights. Format with readable Markdown.`;

  const candidateModels = [
    process.env.GEMINI_MODEL,
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.5-flash',
    'gemini-flash-latest',
  ].filter(Boolean);

  let lastError = null;
  for (const modelName of candidateModels) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction,
      });

      const imagePart = {
        inlineData: {
          data: cleanBase64,
          mimeType: mimeType || 'image/jpeg',
        },
      };

      const result = await model.generateContent([fullPrompt, imagePart]);
      const response = await result.response;
      return response.text();
    } catch (err) {
      lastError = err;
      console.warn(`[Gemini Vision] Model ${modelName} encountered: ${err.message}. Trying next candidate...`);
    }
  }

  throw lastError || new Error('All candidate Gemini models failed to process image');
}

