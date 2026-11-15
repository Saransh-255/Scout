import { handleCors } from '../src/lib/http.js';

export default async function handler(req, res) {
  if (handleCors(req, res, 'GET,OPTIONS')) return;

  return res.status(200).json({
    status: 'ok',
    service: 'Scout AI Backend',
    phase: 'Phase 1 & Phase 2: Core Itinerary Engine & Automated Advisory Aggregation',
    timestamp: new Date().toISOString(),
  });
}

