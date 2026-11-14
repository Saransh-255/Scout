import { TravelAdvisory } from '@/types/itinerary';

export interface CountryAdvisoryMeta {
  rank: number;
  country: string;
  advisory_url: string;
}

export const OFFICIAL_COUNTRY_ADVISORIES: CountryAdvisoryMeta[] = [
  {"rank":1,"country":"France","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/france.html"},
  {"rank":2,"country":"Spain","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/spain.html"},
  {"rank":3,"country":"United States","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/united-states.html"},
  {"rank":4,"country":"Türkiye","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/turkey.html"},
  {"rank":5,"country":"Italy","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/italy.html"},
  {"rank":6,"country":"Mexico","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/mexico.html"},
  {"rank":7,"country":"United Kingdom","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/united-kingdom.html"},
  {"rank":8,"country":"Germany","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/germany.html"},
  {"rank":9,"country":"Japan","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/japan.html"},
  {"rank":10,"country":"Saudi Arabia","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/saudi-arabia.html"},
  {"rank":11,"country":"Portugal","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/portugal.html"},
  {"rank":12,"country":"Greece","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/greece.html"},
  {"rank":13,"country":"Austria","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/austria.html"},
  {"rank":14,"country":"Poland","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/poland.html"},
  {"rank":15,"country":"Canada","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/canada.html"},
  {"rank":16,"country":"Egypt","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/egypt.html"},
  {"rank":17,"country":"South Korea","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/south-korea.html"},
  {"rank":18,"country":"Netherlands","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/netherlands.html"},
  {"rank":19,"country":"Croatia","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/croatia.html"},
  {"rank":20,"country":"Denmark","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/denmark.html"},
  {"rank":21,"country":"Indonesia","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/indonesia.html"},
  {"rank":22,"country":"Romania","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/romania.html"},
  {"rank":23,"country":"Czechia","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/czech-republic.html"},
  {"rank":24,"country":"Hungary","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/hungary.html"},
  {"rank":25,"country":"Singapore","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/singapore.html"},
  {"rank":26,"country":"Albania","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/albania.html"},
  {"rank":27,"country":"United Arab Emirates","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/united-arab-emirates.html"},
  {"rank":28,"country":"Ireland","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/ireland.html"},
  {"rank":29,"country":"Morocco","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/morocco.html"},
  {"rank":30,"country":"Malaysia","advisory_url":"https://travel.state.gov/en/international-travel/travel-advisories/malaysia.html"}
];

const CITY_COUNTRY_MAP: Record<string, string> = {
  'paris': 'France',
  'nice': 'France',
  'lyon': 'France',
  'marseille': 'France',
  'bordeaux': 'France',
  'madrid': 'Spain',
  'barcelona': 'Spain',
  'seville': 'Spain',
  'valencia': 'Spain',
  'tokyo': 'Japan',
  'kyoto': 'Japan',
  'osaka': 'Japan',
  'sapporo': 'Japan',
  'rome': 'Italy',
  'florence': 'Italy',
  'venice': 'Italy',
  'milan': 'Italy',
  'naples': 'Italy',
  'london': 'United Kingdom',
  'edinburgh': 'United Kingdom',
  'manchester': 'United Kingdom',
  'uk': 'United Kingdom',
  'great britain': 'United Kingdom',
  'england': 'United Kingdom',
  'scotland': 'United Kingdom',
  'new york': 'United States',
  'san francisco': 'United States',
  'los angeles': 'United States',
  'miami': 'United States',
  'usa': 'United States',
  'america': 'United States',
  'istanbul': 'Türkiye',
  'antalya': 'Türkiye',
  'cappadocia': 'Türkiye',
  'ankara': 'Türkiye',
  'turkey': 'Türkiye',
  'mexico city': 'Mexico',
  'cancun': 'Mexico',
  'guadalajara': 'Mexico',
  'berlin': 'Germany',
  'munich': 'Germany',
  'frankfurt': 'Germany',
  'riyadh': 'Saudi Arabia',
  'jeddah': 'Saudi Arabia',
  'lisbon': 'Portugal',
  'porto': 'Portugal',
  'athens': 'Greece',
  'santorini': 'Greece',
  'mykonos': 'Greece',
  'vienna': 'Austria',
  'salzburg': 'Austria',
  'warsaw': 'Poland',
  'krakow': 'Poland',
  'toronto': 'Canada',
  'vancouver': 'Canada',
  'montreal': 'Canada',
  'cairo': 'Egypt',
  'alexandria': 'Egypt',
  'seoul': 'South Korea',
  'busan': 'South Korea',
  'korea': 'South Korea',
  'amsterdam': 'Netherlands',
  'rotterdam': 'Netherlands',
  'zagreb': 'Croatia',
  'dubrovnik': 'Croatia',
  'split': 'Croatia',
  'copenhagen': 'Denmark',
  'bali': 'Indonesia',
  'jakarta': 'Indonesia',
  'bucharest': 'Romania',
  'prague': 'Czechia',
  'czech republic': 'Czechia',
  'budapest': 'Hungary',
  'singapore': 'Singapore',
  'tirana': 'Albania',
  'dubai': 'United Arab Emirates',
  'abu dhabi': 'United Arab Emirates',
  'uae': 'United Arab Emirates',
  'dublin': 'Ireland',
  'marrakech': 'Morocco',
  'casablanca': 'Morocco',
  'rabat': 'Morocco',
  'kuala lumpur': 'Malaysia',
  'penang': 'Malaysia',
};

/**
 * Checks if a destination string matches one of the 30 countries with official advisories.
 */
export function findAdvisoryForDestination(destination?: string | null): CountryAdvisoryMeta | null {
  if (!destination || typeof destination !== 'string') return null;
  const normalized = destination.toLowerCase().trim();

  // 1. Direct country name match
  for (const item of OFFICIAL_COUNTRY_ADVISORIES) {
    const cName = item.country.toLowerCase();
    if (
      normalized === cName ||
      normalized.includes(cName) ||
      new RegExp(`\\b${cName}\\b`, 'i').test(normalized)
    ) {
      return item;
    }
  }

  // 2. City or alias match
  for (const [key, countryName] of Object.entries(CITY_COUNTRY_MAP)) {
    if (
      normalized === key ||
      normalized.includes(key) ||
      new RegExp(`\\b${key}\\b`, 'i').test(normalized)
    ) {
      const found = OFFICIAL_COUNTRY_ADVISORIES.find(
        (c) => c.country.toLowerCase() === countryName.toLowerCase()
      );
      if (found) return found;
    }
  }

  return null;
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

const CANDIDATE_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
];

const API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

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

/**
 * Client-side Gemini fallback parser for official US State Department advisory.
 * Uses gemini-3.5-flash-lite and gemini-3.1-flash-lite.
 */
async function extractAdvisoryViaClientGemini(
  meta: CountryAdvisoryMeta,
  apiKey?: string
): Promise<TravelAdvisory> {
  const resolvedKey =
    apiKey?.trim() ||
    (process.env.EXPO_PUBLIC_GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim();

  if (!resolvedKey) {
    // Return structured default if no key is configured
    return {
      country: meta.country,
      rank: meta.rank,
      advisoryUrl: meta.advisory_url,
      advisoryLevel: 1,
      levelDescription: 'Level 1: Exercise Normal Precautions',
      badgeColor: 'green',
      summary: `Official travel advisory for ${meta.country}. Exercise normal precautions when traveling.`,
      alertAreas: [],
      keyPrecautions: ['Keep copies of travel documents', 'Follow local laws and directives', 'Enroll in Smart Traveler Enrollment Program (STEP)'],
      source: 'state_gov_catalog',
    };
  }

  const prompt = `
You are an expert government travel safety and intelligence analyst with comprehensive knowledge of official US Department of State Travel Advisories.
Advisory Country: "${meta.country}"
Official Advisory URL: "${meta.advisory_url}"

TASK:
Provide the official US Department of State Travel Advisory details for "${meta.country}".
Extract:
1. Current official Advisory Level (1: Exercise Normal Precautions, 2: Exercise Increased Caution, 3: Reconsider Travel, 4: Do Not Travel)
2. Exact level description string
3. Executive summary of why this level is assigned
4. Specific alert areas or regional cautions (if any)
5. 3-4 key practical precautions travelers should take

Return ONLY a valid JSON object matching this schema:
{
  "country": "${meta.country}",
  "advisoryUrl": "${meta.advisory_url}",
  "advisoryLevel": 1, // integer 1, 2, 3, or 4
  "levelDescription": "Level 1: Exercise Normal Precautions",
  "badgeColor": "green", // "green" for level 1, "amber" for level 2, "orange" for level 3, "red" for level 4
  "summary": "String (Clear 2-sentence summary of the official advisory and why it was issued)",
  "alertAreas": ["String"],
  "keyPrecautions": ["String"],
  "source": "state_gov_catalog"
}
`;

  let lastError: any = null;
  for (const model of CANDIDATE_MODELS) {
    try {
      const endpoint = `${API_BASE_URL}/${model}:generateContent?key=${encodeURIComponent(resolvedKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || `HTTP ${res.status}`);
      }

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = parseJsonFromText(text);

      const level = Number(parsed.advisoryLevel) || 1;
      const badgeColor =
        level === 1 ? 'green' : level === 2 ? 'amber' : level === 3 ? 'orange' : 'red';

      return {
        country: parsed.country || meta.country,
        rank: meta.rank,
        advisoryUrl: meta.advisory_url,
        advisoryLevel: level,
        levelDescription: parsed.levelDescription || `Level ${level} Advisory`,
        badgeColor: parsed.badgeColor || badgeColor,
        summary: parsed.summary || `Official travel advisory for ${meta.country}.`,
        alertAreas: Array.isArray(parsed.alertAreas) ? parsed.alertAreas : [],
        keyPrecautions: Array.isArray(parsed.keyPrecautions) ? parsed.keyPrecautions : [],
        source: parsed.source || 'state_gov_catalog',
        challengeDetected: false,
      };
    } catch (err: any) {
      lastError = err;
      console.warn(`[Advisory Gemini Client] Model ${model} encountered: ${err.message}. Trying next candidate...`);
    }
  }

  throw lastError || new Error(`Failed to extract advisory for ${meta.country}`);
}

/**
 * Fetches the official travel advisory for a destination.
 * Checks backend endpoint /api/destinations/advisory first.
 * Falls back to client-side extraction using Gemini 3.5 Flash-Lite if backend is unavailable.
 */
export async function fetchCountryAdvisory(
  destination: string,
  apiKey?: string,
  backendUrl: string = DEFAULT_BACKEND_URL
): Promise<TravelAdvisory | null> {
  const match = findAdvisoryForDestination(destination);
  if (!match) return null;

  const targetBackend = resolveBackendUrl(backendUrl);
  const endpoint = `${targetBackend}/api/destinations/advisory?destination=${encodeURIComponent(
    destination
  )}${apiKey ? `&apiKey=${encodeURIComponent(apiKey)}` : ''}`;

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });

    const data = await res.json();
    if (res.ok && data.success && data.advisory) {
      return data.advisory as TravelAdvisory;
    }
  } catch (err: any) {
    console.warn(`[Advisory API] Backend fetch failed (${err.message}). Using client-side Gemini extraction...`);
  }

  // Fallback to client-side extraction using Gemini 3.5 Flash-Lite
  try {
    return await extractAdvisoryViaClientGemini(match, apiKey);
  } catch (clientErr: any) {
    console.error(`[Advisory API] Client-side extraction error:`, clientErr);
    return null;
  }
}
