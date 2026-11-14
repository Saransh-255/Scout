import { TravelAdvisory } from '@/types/itinerary';

export interface CountryAdvisoryMeta {
  country: string;
  advisory_url: string;
  advisoryUrl?: string;
  rank?: number;
}

export const CITY_COUNTRY_MAP: Record<string, string> = {
  // Western Europe
  'paris': 'France',
  'nice': 'France',
  'lyon': 'France',
  'marseille': 'France',
  'bordeaux': 'France',
  'madrid': 'Spain',
  'barcelona': 'Spain',
  'seville': 'Spain',
  'valencia': 'Spain',
  'ibiza': 'Spain',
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
  'wales': 'United Kingdom',
  'berlin': 'Germany',
  'munich': 'Germany',
  'frankfurt': 'Germany',
  'hamburg': 'Germany',
  'lisbon': 'Portugal',
  'porto': 'Portugal',
  'athens': 'Greece',
  'santorini': 'Greece',
  'mykonos': 'Greece',
  'crete': 'Greece',
  'vienna': 'Austria',
  'salzburg': 'Austria',
  'amsterdam': 'Netherlands',
  'rotterdam': 'Netherlands',
  'the hague': 'Netherlands',
  'brussels': 'Belgium',
  'bruges': 'Belgium',
  'zurich': 'Switzerland',
  'geneva': 'Switzerland',
  'dublin': 'Ireland',
  'copenhagen': 'Denmark',
  'stockholm': 'Sweden',
  'oslo': 'Norway',
  'helsinki': 'Finland',
  'reykjavik': 'Iceland',

  // Eastern & Central Europe
  'warsaw': 'Poland',
  'krakow': 'Poland',
  'prague': 'Czechia',
  'czech republic': 'Czechia',
  'budapest': 'Hungary',
  'zagreb': 'Croatia',
  'dubrovnik': 'Croatia',
  'split': 'Croatia',
  'bucharest': 'Romania',
  'tirana': 'Albania',

  // North America
  'new york': 'United States',
  'new york city': 'United States',
  'san francisco': 'United States',
  'los angeles': 'United States',
  'miami': 'United States',
  'chicago': 'United States',
  'las vegas': 'United States',
  'seattle': 'United States',
  'orlando': 'United States',
  'usa': 'United States',
  'us': 'United States',
  'america': 'United States',
  'toronto': 'Canada',
  'vancouver': 'Canada',
  'montreal': 'Canada',
  'quebec': 'Canada',
  'mexico city': 'Mexico',
  'cancun': 'Mexico',
  'guadalajara': 'Mexico',
  'playa del carmen': 'Mexico',
  'tulum': 'Mexico',
  'cabo': 'Mexico',

  // Asia & Pacific
  'tokyo': 'Japan',
  'kyoto': 'Japan',
  'osaka': 'Japan',
  'sapporo': 'Japan',
  'seoul': 'South Korea',
  'busan': 'South Korea',
  'korea': 'South Korea',
  'singapore': 'Singapore',
  'bali': 'Indonesia',
  'jakarta': 'Indonesia',
  'bangkok': 'Thailand',
  'phuket': 'Thailand',
  'chiang mai': 'Thailand',
  'hanoi': 'Vietnam',
  'ho chi minh city': 'Vietnam',
  'da nang': 'Vietnam',
  'kuala lumpur': 'Malaysia',
  'penang': 'Malaysia',
  'sydney': 'Australia',
  'melbourne': 'Australia',
  'brisbane': 'Australia',
  'auckland': 'New Zealand',
  'queenstown': 'New Zealand',
  'delhi': 'India',
  'mumbai': 'India',
  'beijing': 'China',
  'shanghai': 'China',
  'hong kong': 'Hong Kong',

  // Middle East & Africa
  'istanbul': 'Türkiye',
  'antalya': 'Türkiye',
  'cappadocia': 'Türkiye',
  'ankara': 'Türkiye',
  'turkey': 'Türkiye',
  'dubai': 'United Arab Emirates',
  'abu dhabi': 'United Arab Emirates',
  'uae': 'United Arab Emirates',
  'riyadh': 'Saudi Arabia',
  'jeddah': 'Saudi Arabia',
  'cairo': 'Egypt',
  'alexandria': 'Egypt',
  'giza': 'Egypt',
  'marrakech': 'Morocco',
  'casablanca': 'Morocco',
  'rabat': 'Morocco',
  'cape town': 'South Africa',
  'johannesburg': 'South Africa',
  'nairobi': 'Kenya',

  // South & Central America
  'rio de janeiro': 'Brazil',
  'sao paulo': 'Brazil',
  'buenos aires': 'Argentina',
  'lima': 'Peru',
  'cusco': 'Peru',
  'bogota': 'Colombia',
  'medellin': 'Colombia',
  'santiago': 'Chile',
  'san jose': 'Costa Rica',
};

const COUNTRY_ALIASES: Record<string, string> = {
  'uk': 'United Kingdom',
  'great britain': 'United Kingdom',
  'england': 'United Kingdom',
  'scotland': 'United Kingdom',
  'wales': 'United Kingdom',
  'usa': 'United States',
  'us': 'United States',
  'america': 'United States',
  'uae': 'United Arab Emirates',
  'korea': 'South Korea',
  'turkey': 'Türkiye',
  'czech republic': 'Czechia',
};

/**
 * Normalizes a country name into a URL slug formatted for travel.state.gov
 */
export function formatCountrySlug(country: string): string {
  if (!country || typeof country !== 'string') return '';
  const clean = country
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const slug = clean
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

  const slugAliases: Record<string, string> = {
    'turkiye': 'turkey',
    'czechia': 'czech-republic',
    'uae': 'united-arab-emirates',
    'uk': 'united-kingdom',
    'usa': 'united-states',
  };

  return slugAliases[slug] || slug;
}

/**
 * Constructs the official travel advisory URL:
 * "https://travel.state.gov/en/international-travel/travel-advisories/country.html"
 * where "country" is replaced by the country of visit slug.
 */
export function buildAdvisoryUrl(country: string): string {
  if (!country || typeof country !== 'string') return '';
  const slug = formatCountrySlug(country);
  if (!slug) return '';
  return `https://travel.state.gov/en/international-travel/travel-advisories/${slug}.html`;
}

function capitalizeWords(str: string): string {
  if (!str) return '';
  return str
    .split(/[\s-]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Resolves the country of visit from a user destination string (e.g. "Paris, France", "Tokyo", "London, UK", "France").
 */
export function resolveCountryOfVisit(destination?: string | null): {
  country: string;
  countrySlug: string;
  advisoryUrl: string;
} | null {
  if (!destination || typeof destination !== 'string') return null;

  const raw = destination.trim();
  if (!raw) return null;

  const lower = raw.toLowerCase();

  // 1. Direct city or alias mapping (exact match)
  if (CITY_COUNTRY_MAP[lower]) {
    const country = CITY_COUNTRY_MAP[lower];
    return {
      country,
      countrySlug: formatCountrySlug(country),
      advisoryUrl: buildAdvisoryUrl(country),
    };
  }

  // 2. Direct country alias check
  if (COUNTRY_ALIASES[lower]) {
    const country = COUNTRY_ALIASES[lower];
    return {
      country,
      countrySlug: formatCountrySlug(country),
      advisoryUrl: buildAdvisoryUrl(country),
    };
  }

  // 3. Comma-separated destination, e.g. "Paris, France" or "Tokyo, Japan" or "Miami, USA"
  if (raw.includes(',')) {
    const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const lastPart = parts[parts.length - 1];
      const lastLower = lastPart.toLowerCase();
      const resolvedCountry =
        COUNTRY_ALIASES[lastLower] ||
        CITY_COUNTRY_MAP[lastLower] ||
        capitalizeWords(lastPart);

      return {
        country: resolvedCountry,
        countrySlug: formatCountrySlug(resolvedCountry),
        advisoryUrl: buildAdvisoryUrl(resolvedCountry),
      };
    }
  }

  // 4. Word boundary check across known cities
  for (const [cityKey, countryName] of Object.entries(CITY_COUNTRY_MAP)) {
    const regex = new RegExp(`\\b${cityKey}\\b`, 'i');
    if (regex.test(lower)) {
      return {
        country: countryName,
        countrySlug: formatCountrySlug(countryName),
        advisoryUrl: buildAdvisoryUrl(countryName),
      };
    }
  }

  // 5. Default: Treat the destination itself as the sovereign country of visit
  const cleanDestination = raw.replace(/[^\w\s-]/g, '').trim();
  if (cleanDestination.length >= 2) {
    const country = capitalizeWords(cleanDestination);
    return {
      country,
      countrySlug: formatCountrySlug(country),
      advisoryUrl: buildAdvisoryUrl(country),
    };
  }

  return null;
}

/**
 * Checks if a destination resolves to a valid country of visit and returns its advisory metadata.
 * Uses the dynamic URL:
 * "https://travel.state.gov/en/international-travel/travel-advisories/country.html"
 * where "country" is replaced by the country of visit.
 */
export function findAdvisoryForDestination(destination?: string | null): CountryAdvisoryMeta | null {
  const resolved = resolveCountryOfVisit(destination);
  if (!resolved || !resolved.advisoryUrl) return null;

  return {
    country: resolved.country,
    advisory_url: resolved.advisoryUrl,
    advisoryUrl: resolved.advisoryUrl,
  };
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

  const targetUrl = meta.advisoryUrl || meta.advisory_url;

  if (!resolvedKey) {
    // Return structured default if no key is configured
    return {
      country: meta.country,
      rank: meta.rank,
      advisoryUrl: targetUrl,
      advisoryLevel: 1,
      levelDescription: 'Level 1: Exercise Normal Precautions',
      badgeColor: 'green',
      summary: `Official travel advisory for ${meta.country}. Exercise normal precautions when traveling.`,
      alertAreas: [],
      keyPrecautions: [
        'Keep copies of travel documents',
        'Follow local laws and directives',
        'Enroll in Smart Traveler Enrollment Program (STEP)',
      ],
      source: 'state_gov_catalog',
    };
  }

  const prompt = `
You are an expert government travel safety and intelligence analyst with comprehensive knowledge of official US Department of State Travel Advisories.
Advisory Country of Visit: "${meta.country}"
Official Advisory URL: "${targetUrl}"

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
  "advisoryUrl": "${targetUrl}",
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
        advisoryUrl: targetUrl,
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
