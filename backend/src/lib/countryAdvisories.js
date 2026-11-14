import { GoogleGenerativeAI } from '@google/generative-ai';

/**
 * 30 Top Destinations with Official US State Department Travel Advisory URLs
 */
export const OFFICIAL_COUNTRY_ADVISORIES = [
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

// Well-known destination city / alias mapping to countries
const CITY_COUNTRY_MAP = {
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
 * Matches a user destination string (e.g. "Paris, France", "Tokyo", "London, UK")
 * against the 30 countries with official travel advisories.
 */
export function findAdvisoryForDestination(destination) {
  if (!destination || typeof destination !== 'string') return null;

  const normalized = destination.toLowerCase().trim();

  // 1. Direct match on country name
  for (const item of OFFICIAL_COUNTRY_ADVISORIES) {
    const cName = item.country.toLowerCase();
    // e.g. "France", "France, Europe", "Paris, France"
    if (
      normalized === cName ||
      normalized.includes(cName) ||
      new RegExp(`\\b${cName}\\b`, 'i').test(normalized)
    ) {
      return item;
    }
  }

  // 2. City or alias matching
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
  if (!isChallenge && html && html.length > 200) {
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
    // When Cloudflare or 403 occurs, use Gemini 3.5 Flash-Lite's deep knowledge of official US State Department advisories
    prompt = `
You are an expert government travel safety and intelligence analyst with comprehensive knowledge of official US Department of State Travel Advisories.
Advisory Country: "${country}"
Official Advisory URL: "${advisoryUrl}"

TASK:
Provide the official US Department of State Travel Advisory details for "${country}".
Extract:
1. Current official Advisory Level (1: Exercise Normal Precautions, 2: Exercise Increased Caution, 3: Reconsider Travel, 4: Do Not Travel)
2. Exact level description string
3. Executive summary of why this level is assigned (e.g. terrorism, crime, civil unrest, or normal safety)
4. Specific alert areas or regional cautions (e.g. border areas, specific states/districts)
5. 3-4 key practical precautions travelers should take

Return ONLY a valid JSON object matching this schema:
{
  "country": "${country}",
  "advisoryUrl": "${advisoryUrl}",
  "advisoryLevel": 2, // integer 1, 2, 3, or 4
  "levelDescription": "Level 2: Exercise Increased Caution",
  "badgeColor": "amber", // "green" for level 1, "amber" for level 2, "orange" for level 3, "red" for level 4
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
 * Resolves destination to one of the 30 advisory countries, fetches advisory HTML,
 * and extracts structured advisory data using Gemini 3.5 Flash-Lite.
 */
export async function getCountryTravelAdvisory({ destination, apiKey }) {
  const match = findAdvisoryForDestination(destination);
  if (!match) {
    return {
      matched: false,
      destination,
      advisory: null,
    };
  }

  const fetchResult = await fetchAdvisoryHtml(match.advisory_url);

  const extraction = await extractAdvisoryWithGemini({
    html: fetchResult.html,
    country: match.country,
    advisoryUrl: match.advisory_url,
    isChallenge: fetchResult.isChallenge,
    apiKey,
  });

  return {
    matched: true,
    destination,
    rank: match.rank,
    advisory: {
      rank: match.rank,
      ...extraction,
    },
  };
}
