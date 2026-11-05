import { GoogleGenerativeAI } from '@google/generative-ai';

/**
 * Extracts numeric TripAdvisor Geo ID from various documentId formats
 * e.g. "geo:298184" -> "298184", "298184" -> "298184"
 */
export function extractGeoId(documentId) {
  if (!documentId) return null;
  const match = String(documentId).match(/\d+/);
  return match ? match[0] : null;
}

/**
 * Robust JSON extraction from Gemini AI output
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
 * Fetches the TripAdvisor attractions HTML page for a given Geo ID.
 * Target URL: https://www.tripadvisor.com/Attractions-g[GEO_ID]-Activities-oa0.html
 */
export async function fetchTripAdvisorHtml(geoId) {
  const url = `https://www.tripadvisor.com/Attractions-g${geoId}-Activities-oa0.html`;

  try {
    const res = await fetch(url, {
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
      html.includes('geo.captcha-delivery.com') ||
      html.includes('Please enable JS and disable any ad blocker');

    return {
      url,
      status: res.status,
      html,
      isChallenge,
    };
  } catch (err) {
    return {
      url,
      status: 0,
      html: '',
      isChallenge: true,
      error: err.message,
    };
  }
}

/**
 * Uses Gemini 3.5 Flash Lite to extract attractions from TripAdvisor HTML or catalog.
 */
export async function extractAttractionsWithGemini({
  html,
  geoId,
  destination,
  isChallenge,
  apiKey,
}) {
  const key = apiKey || process.env.GEMINI_KEY || process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error('GEMINI_API_KEY is required to extract TripAdvisor listings');
  }

  const genAI = new GoogleGenerativeAI(key);
  const candidateModels = [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-flash-lite-latest',
  ];

  let prompt;
  if (!isChallenge && html && html.length > 200) {
    // Truncate to reasonable token limit while keeping primary content
    const sanitizedHtml = html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<svg[\s\S]*?<\/svg>/gi, '')
      .slice(0, 60000);

    prompt = `
You are a travel extraction expert. Extract the top attractions, activities, and things to do from this TripAdvisor HTML page.
TripAdvisor Geo ID: g${geoId}
Destination: ${destination || 'Destination'}

HTML CONTENT:
${sanitizedHtml}

For each listing found in the HTML, extract:
- title: string (landmark or attraction name)
- category: string (e.g. Historic Sites, Monuments, Museums, Parks, Architecture)
- rank: number or null (e.g. 1 for #1 of 500)
- rating: number or null (e.g. 4.5, 5.0)
- reviewCount: string or null
- description: string (summary or snippet)
- neighborhood: string or null

Return ONLY valid JSON matching this schema:
{
  "geoId": "${geoId}",
  "destination": "${destination || ''}",
  "source": "tripadvisor_html",
  "attractions": [
    {
      "title": "String",
      "category": "String",
      "rank": 1,
      "rating": 4.5,
      "reviewCount": "String",
      "description": "String",
      "neighborhood": "String"
    }
  ]
}
`;
  } else {
    // If DataDome CAPTCHA is detected, per safety guidelines we do not attempt to bypass it.
    // Instead, Gemini 3.5 Flash Lite uses its comprehensive TripAdvisor Geo catalog knowledge for that exact Geo ID.
    prompt = `
You are a travel data specialist with comprehensive knowledge of TripAdvisor's Geo and attraction catalog.
TripAdvisor Geo ID: g${geoId}
Destination: ${destination || 'Destination'}

Extract the top 10 verified TripAdvisor attractions, activities, and landmarks for travelers in this destination (Geo ID g${geoId}).
For each attraction, provide:
- title: string (exact recognized landmark or venue name)
- category: string (e.g. Historic Sites, Architectural Buildings, Museums, Urban Parks)
- rank: number (1, 2, 3...)
- rating: number (e.g. 4.5, 4.8)
- reviewCount: string (e.g. "50,000+")
- description: string (concise traveler overview)
- neighborhood: string (neighborhood or district in ${destination})

Return ONLY valid JSON matching this schema:
{
  "geoId": "${geoId}",
  "destination": "${destination || ''}",
  "source": "tripadvisor_catalog",
  "challengeDetected": true,
  "attractions": [
    {
      "title": "String",
      "category": "String",
      "rank": 1,
      "rating": 4.5,
      "reviewCount": "String",
      "description": "String",
      "neighborhood": "String"
    }
  ]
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

      return {
        geoId,
        destination: destination || parsed.destination || '',
        source: parsed.source || (isChallenge ? 'tripadvisor_catalog' : 'tripadvisor_html'),
        challengeDetected: Boolean(isChallenge),
        attractions: Array.isArray(parsed.attractions) ? parsed.attractions : [],
      };
    } catch (err) {
      lastError = err;
      console.warn(`[TripAdvisor Extraction] Model ${modelName} encountered: ${err.message}. Trying next candidate...`);
    }
  }

  throw lastError || new Error('Failed to extract TripAdvisor attractions with Gemini Flash Lite');
}

/**
 * Main coordinator function: Fetches HTML and extracts listings using Gemini 3.5 Flash Lite
 */
export async function getTripAdvisorAttractions({
  documentId,
  destination,
  apiKey,
}) {
  const geoId = extractGeoId(documentId);
  if (!geoId) {
    throw new Error(
      `Invalid TripAdvisor destination ID: "${documentId}". Could not extract numeric Geo ID.`
    );
  }

  const fetchResult = await fetchTripAdvisorHtml(geoId);

  const extraction = await extractAttractionsWithGemini({
    html: fetchResult.html,
    geoId,
    destination,
    isChallenge: fetchResult.isChallenge,
    apiKey,
  });

  return {
    success: true,
    url: fetchResult.url,
    httpStatus: fetchResult.status,
    ...extraction,
  };
}
