import { handleCors, methodNotAllowed } from '../../src/lib/http.js';
import { getCountryTravelAdvisory } from '../../src/lib/countryAdvisories.js';

export default async function handler(req, res) {
  if (handleCors(req, res, 'GET,OPTIONS')) return;
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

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

