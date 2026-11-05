export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  return res.status(200).json({
    status: 'ok',
    service: 'Scout AI Backend',
    phase: 'Phase 1 & Phase 2: Core Itinerary Engine & Automated Advisory Aggregation',
    timestamp: new Date().toISOString(),
  });
}

