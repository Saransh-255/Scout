import { getCountryTravelAdvisory, findAdvisoryForDestination } from '../../src/lib/countryAdvisories.js';

export default async function handler(req, res) {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  try {
    const destination = (req.query.destination || req.query.country || '').trim();

    if (!destination) {
      return res.status(400).json({
        success: false,
        error: 'Missing required query parameter "destination" or "country".',
      });
    }

    const result = await getCountryTravelAdvisory({
      destination,
      apiKey: req.query.apiKey || undefined,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    console.error('[Advisory API] Error:', err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Failed to fetch country travel advisory',
    });
  }
}

