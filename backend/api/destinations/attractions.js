import { getTripAdvisorAttractions } from '../../src/lib/tripadvisorAttractions.js';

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
    const documentId = req.query.documentId || req.query.geoId;
    const destination = req.query.destination || '';

    if (!documentId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required query parameter "documentId" or "geoId".',
      });
    }

    const result = await getTripAdvisorAttractions({
      documentId,
      destination,
      apiKey: req.query.apiKey || undefined,
    });

    return res.status(200).json(result);
  } catch (err) {
    console.error('[Attractions API] Error:', err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Failed to fetch TripAdvisor attractions',
    });
  }
}

