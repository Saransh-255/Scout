import { GoogleGenerativeAI } from '@google/generative-ai';

// Mapping of major world destination cities and common aliases to their sovereign countries
export const CITY_COUNTRY_MAP = {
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

// Common country alias normalization
const COUNTRY_ALIASES = {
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
export function formatCountrySlug(country) {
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

  const slugAliases = {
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
export function buildAdvisoryUrl(country) {
  if (!country || typeof country !== 'string') return null;
  const slug = formatCountrySlug(country);
  if (!slug) return null;
  return `https://travel.state.gov/en/international-travel/travel-advisories/${slug}.html`;
}

function capitalizeWords(str) {
  if (!str) return '';
  return str
    .split(/[\s-]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Resolves the country of visit from a user destination string (e.g. "Paris, France", "Tokyo", "London, UK", "France").
 */
export function resolveCountryOfVisit(destination) {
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
 * Finds the official travel advisory details for a destination.
 * Uses the dynamic URL pattern:
 * "https://travel.state.gov/en/international-travel/travel-advisories/country.html"
 * where "country" is replaced by the country of visit.
 */
export function findAdvisoryForDestination(destination) {
  const resolved = resolveCountryOfVisit(destination);
  if (!resolved || !resolved.advisoryUrl) return null;

  return {
    country: resolved.country,
    countrySlug: resolved.countrySlug,
    advisory_url: resolved.advisoryUrl,
    advisoryUrl: resolved.advisoryUrl,
  };
}

/**
 * Robust JSON extraction helper
 */
function parseJsonFromText(rawText) {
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
 * Fetches the raw HTML from the official advisory URL.
 */
export async function fetchAdvisoryHtml(advisoryUrl) {
  try {
    const res = await fetch(advisoryUrl, {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(12000),
    });

    const html = await res.text();
    const isChallenge =
      res.status === 403 ||
      html.includes('Cloudflare') ||
      html.includes('cf-browser-verification') ||
      html.includes('Just a moment...');

    return {
      url: advisoryUrl,
      status: res.status,
      html,
      isChallenge,
    };
  } catch (err) {
    return {
      url: advisoryUrl,
      status: 0,
      html: '',
      isChallenge: true,
      error: err.message,
    };
  }
}

/**
 * Uses Gemini 3.5 Flash Lite to extract structured advisory information
 * from the HTML or official US State Department advisory catalog knowledge.
 */
export async function extractAdvisoryWithGemini({
  html,
  country,
  advisoryUrl,
  isChallenge,
  apiKey,
}) {
  const key =
    apiKey ||
    process.env.GEMINI_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.EXPO_PUBLIC_GEMINI_API_KEY;

  if (!key) {
    throw new Error('GEMINI_API_KEY is required to parse official travel advisory');
  }

  const genAI = new GoogleGenerativeAI(key);
  const candidateModels = [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3.6-flash',
  ];

  let prompt;
  if (!isChallenge && html && html.length > 200 && !html.includes('404 Not Found')) {
    const sanitizedHtml = html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<svg[\s\S]*?<\/svg>/gi, '')
      .slice(0, 60000);

    prompt = `
You are an expert government travel safety and intelligence analyst.
Extract the official US Department of State Travel Advisory details from the following HTML page for "${country}".
Advisory URL: "${advisoryUrl}"

HTML CONTENT:
${sanitizedHtml}

TASK:
Extract the official advisory level (1, 2, 3, or 4), level description, executive summary, regional alert areas (if any), and key safety precautions for travelers.

Return ONLY a valid JSON object matching this schema:
{
  "country": "${country}",
  "advisoryUrl": "${advisoryUrl}",
  "advisoryLevel": 2, // integer 1, 2, 3, or 4
  "levelDescription": "Level 2: Exercise Increased Caution", // e.g. "Level 1: Exercise Normal Precautions" | "Level 2: Exercise Increased Caution" | "Level 3: Reconsider Travel" | "Level 4: Do Not Travel"
  "badgeColor": "amber", // "green" for level 1, "amber" for level 2, "orange" for level 3, "red" for level 4
  "summary": "String (Clear 2-sentence summary of the official advisory and why it was issued)",
  "alertAreas": [
    "String (Specific regions, border zones, or city neighborhoods with elevated risk)"
  ],
  "keyPrecautions": [
    "String (Actionable safety and situational awareness advice for travelers)"
  ],
  "source": "state_gov_html"
}
`;
  } else {
    // When Cloudflare challenge or 403 occurs, use Gemini 3.5 Flash-Lite's deep knowledge of official US State Department advisories
    prompt = `
You are an expert government travel safety and intelligence analyst with comprehensive knowledge of official US Department of State Travel Advisories.
Advisory Country of Visit: "${country}"
Official Advisory URL: "${advisoryUrl}"

TASK:
Provide the official US Department of State Travel Advisory details for "${country}".
Extract:
1. Current official Advisory Level (1: Exercise Normal Precautions, 2: Exercise Increased Caution, 3: Reconsider Travel, 4: Do Not Travel)
2. Exact level description string
3. Executive summary of why this level is assigned (e.g. terrorism, crime, health, or normal safety)
4. Specific alert areas or regional cautions (e.g. border areas, specific states/districts, or empty if none)
5. 3-4 key practical precautions travelers should take

Return ONLY a valid JSON object matching this schema:
{
  "country": "${country}",
  "advisoryUrl": "${advisoryUrl}",
  "advisoryLevel": 1, // integer 1, 2, 3, or 4
  "levelDescription": "Level 1: Exercise Normal Precautions",
  "badgeColor": "green", // "green" for level 1, "amber" for level 2, "orange" for level 3, "red" for level 4
  "summary": "String (Clear 2-sentence summary of the official advisory and why it was issued)",
  "alertAreas": [
    "String (Specific regions, border zones, or city neighborhoods with elevated risk)"
  ],
  "keyPrecautions": [
    "String (Actionable safety and situational awareness advice for travelers)"
  ],
  "source": "state_gov_catalog",
  "challengeDetected": true
}
`;
  }

  let lastError = null;
  for (const modelName of candidateModels) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      });

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const parsed = parseJsonFromText(response.text());

      const level = Number(parsed.advisoryLevel) || 1;
      const badgeColor =
        level === 1 ? 'green' : level === 2 ? 'amber' : level === 3 ? 'orange' : 'red';

      return {
        country: parsed.country || country,
        advisoryUrl: advisoryUrl,
        advisoryLevel: level,
        levelDescription: parsed.levelDescription || `Level ${level} Advisory`,
        badgeColor: parsed.badgeColor || badgeColor,
        summary: parsed.summary || `Official travel advisory for ${country}.`,
        alertAreas: Array.isArray(parsed.alertAreas) ? parsed.alertAreas : [],
        keyPrecautions: Array.isArray(parsed.keyPrecautions) ? parsed.keyPrecautions : [],
        source: parsed.source || (isChallenge ? 'state_gov_catalog' : 'state_gov_html'),
        challengeDetected: Boolean(isChallenge),
      };
    } catch (err) {
      lastError = err;
      console.warn(
        `[Advisory Extraction] Model ${modelName} encountered: ${err.message}. Trying next candidate...`
      );
    }
  }

  throw lastError || new Error(`Failed to extract travel advisory for ${country}`);
}

/**
 * Main coordinator function:
 * Resolves destination to the country of visit, constructs the dynamic URL
 * "https://travel.state.gov/en/international-travel/travel-advisories/country.html",
 * fetches the advisory HTML, and extracts structured advisory data using Gemini 3.5 Flash-Lite.
 */
export async function getCountryTravelAdvisory({ destination, apiKey }) {
  const match = findAdvisoryForDestination(destination);
  if (!match || !match.advisoryUrl) {
    return {
      matched: false,
      destination,
      advisory: null,
    };
  }

  const fetchResult = await fetchAdvisoryHtml(match.advisoryUrl);

  const extraction = await extractAdvisoryWithGemini({
    html: fetchResult.html,
    country: match.country,
    advisoryUrl: match.advisoryUrl,
    isChallenge: fetchResult.isChallenge,
    apiKey,
  });

  return {
    matched: true,
    destination,
    advisory: {
      ...extraction,
    },
  };
}
