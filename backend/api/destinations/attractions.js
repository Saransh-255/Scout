import { handleCors, methodNotAllowed } from '../../src/lib/http.js';
import { getTripAdvisorAttractions } from '../../src/lib/tripadvisorAttractions.js';

export default async function handler(req, res) {
  if (handleCors(req, res, 'GET,OPTIONS')) return;
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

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

