import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import aggregateHandler from '../api/cron/aggregate-advisories.js';
import advisoryHandler from '../api/destinations/advisory.js';
import attractionsHandler from '../api/destinations/attractions.js';
import typeaheadHandler from '../api/destinations/typeahead.js';
import healthHandler from '../api/health.js';
import generateHandler from '../api/itinerary/generate.js';
import healHandler from '../api/itinerary/heal.js';
import visionHandler from '../api/vision/analyze.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '20mb' }));

// Helper adapter for Vercel serverless function handlers
const adapt = (handler) => async (req, res) => {
  try {
    await handler(req, res);
  } catch (err) {
    console.error('Unhandled server error:', err);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: err.message });
    }
  }
};

// Mount Vercel Serverless Function handlers
app.get('/api/health', adapt(healthHandler));
app.get('/api/destinations/typeahead', adapt(typeaheadHandler));
app.get('/api/destinations/attractions', adapt(attractionsHandler));
app.get('/api/destinations/advisory', adapt(advisoryHandler));
app.post('/api/itinerary/generate', adapt(generateHandler));
app.post('/api/itinerary/heal', adapt(healHandler));
app.post('/api/vision/analyze', adapt(visionHandler));
app.get('/api/cron/aggregate-advisories', adapt(aggregateHandler));
app.post('/api/cron/aggregate-advisories', adapt(aggregateHandler));

app.listen(PORT, () => {
  console.log(`🚀 Scout Backend (Phase 1 & 2) running locally on http://localhost:${PORT}`);
  console.log(`📍 Health Check: http://localhost:${PORT}/api/health`);
  console.log(`✨ Generate: POST http://localhost:${PORT}/api/itinerary/generate`);
  console.log(`🩹 Heal: POST http://localhost:${PORT}/api/itinerary/heal`);
  console.log(`📷 Vision Analyze: POST http://localhost:${PORT}/api/vision/analyze`);
  console.log(`🛡️  Advisory Aggregator (Cron): GET/POST http://localhost:${PORT}/api/cron/aggregate-advisories`);
});

