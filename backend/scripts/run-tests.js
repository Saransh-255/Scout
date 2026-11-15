import 'dotenv/config';
import assert from 'node:assert';
import fs from 'node:fs';
import mongoose from 'mongoose';
import aggregateHandler from '../api/cron/aggregate-advisories.js';
import attractionsHandler from '../api/destinations/attractions.js';
import healthHandler from '../api/health.js';
import advisoryHandler from '../api/destinations/advisory.js';
import generateHandler from '../api/itinerary/generate.js';
import healHandler from '../api/itinerary/heal.js';
import visionHandler from '../api/vision/analyze.js';
import { fetchAdvisoryContent } from '../src/lib/advisoryFetcher.js';
import { ADVISORY_SOURCES, getSourcesForCountry } from '../src/lib/advisorySources.js';
import {
  buildAdvisoryUrl,
  formatCountrySlug,
  resolveCountryOfVisit,
  findAdvisoryForDestination,
  fetchAdvisoryHtml,
  getCountryTravelAdvisory,
} from '../src/lib/countryAdvisories.js';
import { normalizeHotelItem, parseAdvisoryForScams, parseJsonFromText } from '../src/lib/gemini.js';
import { validateScamEntry } from '../src/lib/scamIngestion.js';
import { extractGeoId, fetchTripAdvisorHtml } from '../src/lib/tripadvisorAttractions.js';
import { Expense } from '../src/models/Expense.js';
import { ItineraryItem } from '../src/models/ItineraryItem.js';
import { ScamHotspot } from '../src/models/ScamHotspot.js';
import { PointSchema, PolygonSchema } from '../src/models/schemas/geojson.js';
import { Trip } from '../src/models/Trip.js';
import { User } from '../src/models/User.js';

let totalTests = 0;
let passedTests = 0;

function test(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    process.exitCode = 1;
  }
}

async function testAsync(name, fn) {
  totalTests++;
  try {
    await fn();
    console.log(`  ✓ ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    process.exitCode = 1;
  }
}

// Mock Express/Vercel Response object
function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    data: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(key, val) {
      this.headers[key] = val;
      return this;
    },
    json(body) {
      this.data = body;
      return this;
    },
    end() {
      return this;
    },
  };
  return res;
}

console.log('\n--- 1. Testing GeoJSON Point & Polygon Schemas ---');

const PointModel = mongoose.model('TestPoint', new mongoose.Schema({ location: PointSchema }));
const PolygonModel = mongoose.model('TestPolygon', new mongoose.Schema({ area: PolygonSchema }));

test('Valid Point [longitude, latitude] compiles and passes validation', () => {
  const doc = new PointModel({
    location: {
      type: 'Point',
      coordinates: [139.6917, 35.6895], // Tokyo
    },
  });
  const err = doc.validateSync();
  assert.strictEqual(err, undefined);
});

test('Invalid longitude (> 180) fails GeoJSON validation', () => {
  const doc = new PointModel({
    location: {
      type: 'Point',
      coordinates: [200, 35.6895],
    },
  });
  const err = doc.validateSync();
  assert.ok(err, 'Expected validation error');
  assert.ok(err.errors['location.coordinates']);
});

test('Invalid latitude (> 90) fails GeoJSON validation', () => {
  const doc = new PointModel({
    location: {
      type: 'Point',
      coordinates: [100, 95],
    },
  });
  const err = doc.validateSync();
  assert.ok(err, 'Expected validation error');
  assert.ok(err.errors['location.coordinates']);
});

test('Incomplete coordinates (1 item instead of 2) fails GeoJSON validation', () => {
  const doc = new PointModel({
    location: {
      type: 'Point',
      coordinates: [100],
    },
  });
  const err = doc.validateSync();
  assert.ok(err, 'Expected validation error');
  assert.ok(err.errors['location.coordinates']);
});

test('Valid Polygon coordinates passes validation', () => {
  const doc = new PolygonModel({
    area: {
      type: 'Polygon',
      coordinates: [
        [
          [100.0, 0.0],
          [101.0, 0.0],
          [101.0, 1.0],
          [100.0, 1.0],
          [100.0, 0.0],
        ],
      ],
    },
  });
  const err = doc.validateSync();
  assert.strictEqual(err, undefined);
});

console.log('\n--- 2. Testing Mongoose Models & 2dsphere Indexes ---');

test('User model instantiates and validates with GeoJSON homeLocation and lastKnownLocation', () => {
  const user = new User({
    name: 'Alice Traveler',
    email: 'alice@example.com',
    homeLocation: { type: 'Point', coordinates: [-122.4194, 37.7749] },
    lastKnownLocation: { type: 'Point', coordinates: [139.6917, 35.6895] },
  });
  const err = user.validateSync();
  assert.strictEqual(err, undefined);
});

test('User indexes define 2dsphere on lastKnownLocation and homeLocation', () => {
  const indexes = User.schema.indexes();
  const hasLastKnown2d = indexes.some(([idx]) => idx.lastKnownLocation === '2dsphere');
  const hasHome2d = indexes.some(([idx]) => idx.homeLocation === '2dsphere');
  assert.ok(hasLastKnown2d, 'Missing 2dsphere index on User.lastKnownLocation');
  assert.ok(hasHome2d, 'Missing 2dsphere index on User.homeLocation');
});

test('Trip model instantiates and validates with destinationLocation Point', () => {
  const trip = new Trip({
    title: 'Kyoto Cultural Getaway',
    destination: 'Kyoto, Japan',
    destinationLocation: { type: 'Point', coordinates: [135.7681, 35.0116] },
    startDate: new Date('2025-06-01'),
    endDate: new Date('2025-06-05'),
    arrivalTime: '15:30',
    departureTime: '11:00',
    status: 'planning',
  });
  const err = trip.validateSync();
  assert.strictEqual(err, undefined);
  assert.strictEqual(trip.arrivalTime, '15:30');
  assert.strictEqual(trip.departureTime, '11:00');
});

test('Trip indexes define 2dsphere on destinationLocation', () => {
  const indexes = Trip.schema.indexes();
  const has2d = indexes.some(([idx]) => idx.destinationLocation === '2dsphere');
  assert.ok(has2d, 'Missing 2dsphere index on Trip.destinationLocation');
});

test('ItineraryItem model instantiates with GeoJSON Point location and healing metadata', () => {
  const item = new ItineraryItem({
    tripId: new mongoose.Types.ObjectId(),
    dayNumber: 1,
    orderIndex: 0,
    title: 'Visit Fushimi Inari Shrine',
    category: 'sightseeing',
    startTime: '08:30',
    endTime: '11:00',
    durationMinutes: 150,
    placeName: 'Fushimi Inari Taisha',
    location: { type: 'Point', coordinates: [135.7727, 34.9671] },
    status: 'healed',
    healingMeta: {
      isHealed: true,
      healingReason: 'Substituted for canceled morning activity',
      healedAt: new Date(),
    },
  });
  const err = item.validateSync();
  assert.strictEqual(err, undefined);
  assert.strictEqual(item.status, 'healed');
  assert.strictEqual(item.healingMeta.isHealed, true);
});

test('ItineraryItem indexes define 2dsphere on location', () => {
  const indexes = ItineraryItem.schema.indexes();
  const has2d = indexes.some(([idx]) => idx.location === '2dsphere');
  assert.ok(has2d, 'Missing 2dsphere index on ItineraryItem.location');
});

test('Expense model instantiates with optional GeoJSON transaction location', () => {
  const expense = new Expense({
    tripId: new mongoose.Types.ObjectId(),
    amount: 35.5,
    currency: 'USD',
    category: 'food',
    description: 'Ramen dinner in Gion',
    location: { type: 'Point', coordinates: [135.775, 35.0037] },
  });
  const err = expense.validateSync();
  assert.strictEqual(err, undefined);
});

test('ScamHotspot model instantiates with Point location and Polygon riskZone', () => {
  const hotspot = new ScamHotspot({
    name: 'Gion Overcharging Teahouses',
    description: 'Unlicensed touts directing tourists to venues with exorbitant table charges.',
    scamType: 'overcharging',
    severity: 'high',
    city: 'Kyoto',
    country: 'Japan',
    location: { type: 'Point', coordinates: [135.776, 35.003] },
    riskZone: {
      type: 'Polygon',
      coordinates: [
        [
          [135.77, 35.0],
          [135.78, 35.0],
          [135.78, 35.01],
          [135.77, 35.01],
          [135.77, 35.0],
        ],
      ],
    },
    safetyAdvice: 'Always verify menu prices before being seated and avoid street touts.',
  });
  const err = hotspot.validateSync();
  assert.strictEqual(err, undefined);
});

test('ScamHotspot indexes define 2dsphere on both location and riskZone', () => {
  const indexes = ScamHotspot.schema.indexes();
  const hasLocation2d = indexes.some(([idx]) => idx.location === '2dsphere');
  const hasRiskZone2d = indexes.some(([idx]) => idx.riskZone === '2dsphere');
  assert.ok(hasLocation2d, 'Missing 2dsphere index on ScamHotspot.location');
  assert.ok(hasRiskZone2d, 'Missing 2dsphere index on ScamHotspot.riskZone');
});

console.log('\n--- 3. Testing Gemini JSON Parser ---');

test('parseJsonFromText extracts pure JSON', () => {
  const result = parseJsonFromText('{"tripTitle": "Tokyo Tour", "days": 3}');
  assert.strictEqual(result.tripTitle, 'Tokyo Tour');
  assert.strictEqual(result.days, 3);
});

test('parseJsonFromText strips ```json markdown fences', () => {
  const markdown = '```json\n{\n  "tripTitle": "Paris Journey",\n  "count": 5\n}\n```';
  const result = parseJsonFromText(markdown);
  assert.strictEqual(result.tripTitle, 'Paris Journey');
  assert.strictEqual(result.count, 5);
});

test('parseJsonFromText strips plain ``` markdown fences', () => {
  const markdown = '```\n{"healingSummary": "Route updated"}\n```';
  const result = parseJsonFromText(markdown);
  assert.strictEqual(result.healingSummary, 'Route updated');
});

test('parseJsonFromText extracts JSON object embedded in conversational text', () => {
  const raw = 'Here is your itinerary:\n{"destination": "Rome", "status": "ok"}\nHope you enjoy!';
  const result = parseJsonFromText(raw);
  assert.strictEqual(result.destination, 'Rome');
  assert.strictEqual(result.status, 'ok');
});

test('normalizeHotelItem normalizes guessed hotel names to Hotel and category lodging', () => {
  const item1 = normalizeHotelItem({
    title: 'Check-in at Tokyo Marriott Hotel',
    placeName: 'Tokyo Marriott Hotel',
    address: '4-7-36 Kitashinagawa, Shinagawa City, Tokyo',
    category: 'lodging',
    description: 'Check in at the Marriott Hotel and unpack bags.',
  });
  assert.strictEqual(item1.placeName, 'Hotel');
  assert.strictEqual(item1.title, 'Hotel Check-in');
  assert.strictEqual(item1.address, 'Hotel');
  assert.strictEqual(item1.category, 'lodging');

  const item2 = normalizeHotelItem({
    title: 'Check-out from Hilton Paris Opera',
    placeName: 'Hilton Paris Opera',
    address: '108 Rue Saint-Lazare, Paris',
    category: 'lodging',
  });
  assert.strictEqual(item2.placeName, 'Hotel');
  assert.strictEqual(item2.title, 'Hotel Check-out');
  assert.strictEqual(item2.address, 'Hotel');

  const item3 = normalizeHotelItem({
    title: 'Sensō-ji Temple Visit',
    placeName: 'Sensō-ji Temple',
    address: 'Asakusa, Tokyo',
    category: 'sightseeing',
  });
  assert.strictEqual(item3.placeName, 'Sensō-ji Temple');
  assert.strictEqual(item3.title, 'Sensō-ji Temple Visit');
});

console.log('\n--- 4. Testing Vercel Serverless Function Handlers ---');

await testAsync('healthHandler returns 200 with service info', async () => {
  const req = { method: 'GET' };
  const res = createMockRes();
  await healthHandler(req, res);
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.data.status, 'ok');
  assert.strictEqual(res.data.service, 'Scout AI Backend');
});

await testAsync('generateHandler OPTIONS returns 200 with CORS headers', async () => {
  const req = { method: 'OPTIONS' };
  const res = createMockRes();
  await generateHandler(req, res);
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.headers['Access-Control-Allow-Origin'], '*');
});

await testAsync('generateHandler GET returns 405 Method Not Allowed', async () => {
  const req = { method: 'GET' };
  const res = createMockRes();
  await generateHandler(req, res);
  assert.strictEqual(res.statusCode, 405);
  assert.strictEqual(res.data.success, false);
});

await testAsync('generateHandler returns 400 when destination is missing', async () => {
  const req = {
    method: 'POST',
    body: {
      planned_trip_dates: { startDate: '2025-06-01', endDate: '2025-06-05' },
    },
  };
  const res = createMockRes();
  await generateHandler(req, res);
  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.data.success, false);
  assert.ok(res.data.error.includes('destination is required'));
});

await testAsync('generateHandler returns 400 when dates are missing', async () => {
  const req = {
    method: 'POST',
    body: {
      destination: 'Kyoto, Japan',
    },
  };
  const res = createMockRes();
  await generateHandler(req, res);
  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.data.success, false);
  assert.ok(res.data.error.includes('planned_trip_dates with startDate and endDate are required'));
});

await testAsync('healHandler OPTIONS returns 200 with CORS headers', async () => {
  const req = { method: 'OPTIONS' };
  const res = createMockRes();
  await healHandler(req, res);
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.headers['Access-Control-Allow-Origin'], '*');
});

await testAsync('healHandler GET returns 405 Method Not Allowed', async () => {
  const req = { method: 'GET' };
  const res = createMockRes();
  await healHandler(req, res);
  assert.strictEqual(res.statusCode, 405);
  assert.strictEqual(res.data.success, false);
});

await testAsync('healHandler returns 400 when tripId is missing', async () => {
  const req = {
    method: 'POST',
    body: {
      cannotAttendItemId: 'item123',
    },
  };
  const res = createMockRes();
  await healHandler(req, res);
  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.data.success, false);
  assert.ok(res.data.error.includes('tripId is required'));
});

await testAsync('healHandler returns 400 when cannotAttendItemId is missing', async () => {
  const req = {
    method: 'POST',
    body: {
      tripId: 'trip123',
    },
  };
  const res = createMockRes();
  await healHandler(req, res);
  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.data.success, false);
  assert.ok(res.data.error.includes('cannotAttendItemId is required'));
});

console.log('\n--- 5. Testing Advisory Sources & Fetching Pipeline (Phase 2) ---');

test('ADVISORY_SOURCES contains top-traveled destination sources with required schema', () => {
  assert.ok(Array.isArray(ADVISORY_SOURCES));
  assert.ok(ADVISORY_SOURCES.length >= 3, 'Expected at least 3 MVP advisory sources');

  const requiredFields = ['id', 'url', 'country', 'sourceType', 'name'];
  for (const src of ADVISORY_SOURCES) {
    for (const field of requiredFields) {
      assert.ok(src[field], `Source ${src.id || 'unnamed'} missing field: ${field}`);
    }
    assert.ok(src.url.startsWith('https://'), `Source ${src.id} URL must use HTTPS`);
  }

  const countries = ADVISORY_SOURCES.map((s) => s.country.toLowerCase());
  assert.ok(countries.includes('france'), 'Expected France advisory source');
  assert.ok(countries.includes('italy'), 'Expected Italy advisory source');
  assert.ok(countries.includes('thailand'), 'Expected Thailand advisory source');
});

test('getSourcesForCountry filters case-insensitively and accurately', () => {
  const franceMatches = getSourcesForCountry('france');
  assert.strictEqual(franceMatches.length, 1);
  assert.strictEqual(franceMatches[0].country, 'France');

  const upperMatches = getSourcesForCountry('THAILAND');
  assert.strictEqual(upperMatches.length, 1);
  assert.strictEqual(upperMatches[0].country, 'Thailand');

  const emptyMatches = getSourcesForCountry('NonExistentCountry123');
  assert.strictEqual(emptyMatches.length, 0);
});

await testAsync('fetchAdvisoryContent handles invalid URLs gracefully without throwing', async () => {
  const fakeSource = {
    id: 'test-fake',
    url: 'https://invalid-non-existent-domain-1234567.com/safety',
    country: 'TestLand',
    sourceType: 'test',
    name: 'Test Fake',
  };

  const result = await fetchAdvisoryContent(fakeSource);
  assert.strictEqual(result.success, false);
  assert.ok(result.error);
  assert.strictEqual(result.source.id, 'test-fake');
});

console.log('\n--- 6. Testing Scam Hotspot Ingestion & Validation (Phase 2) ---');

test('validateScamEntry validates and sanitizes a valid scam entry with GeoJSON Point', () => {
  const validRaw = {
    name: '  Eiffel Tower Friendship Bracelet Scam  ',
    description: 'Scammers aggressively tie bracelets on tourists then demand cash.',
    scamType: 'friendship_bracelet',
    severity: 'high',
    city: 'Paris',
    country: 'France',
    location: {
      type: 'Point',
      coordinates: [2.2945, 48.8584], // [lng, lat]
    },
    radiusMeters: 300,
    safetyAdvice: 'Firmly keep hands in pockets and say "No" immediately.',
    activeHours: '10:00-22:00',
  };

  const result = validateScamEntry(validRaw);
  assert.strictEqual(result.valid, true);
  assert.strictEqual(result.sanitized.name, 'Eiffel Tower Friendship Bracelet Scam');
  assert.strictEqual(result.sanitized.scamType, 'friendship_bracelet');
  assert.strictEqual(result.sanitized.severity, 'high');
  assert.strictEqual(result.sanitized.location.coordinates[0], 2.2945);
  assert.strictEqual(result.sanitized.location.coordinates[1], 48.8584);
  assert.strictEqual(result.sanitized.radiusMeters, 300);
});

test('validateScamEntry rejects invalid GeoJSON coordinates (out of range latitude)', () => {
  const invalidLat = {
    name: 'Invalid Hotspot',
    description: 'Testing lat out of range',
    scamType: 'pickpocket',
    city: 'Rome',
    country: 'Italy',
    location: {
      type: 'Point',
      coordinates: [12.4964, 150.0], // Latitude 150 is illegal (> 90)
    },
    safetyAdvice: 'Be alert',
  };

  const result = validateScamEntry(invalidLat);
  assert.strictEqual(result.valid, false);
  assert.ok(result.reason.includes('Latitude'));
});

test('validateScamEntry rejects invalid GeoJSON coordinates (out of range longitude)', () => {
  const invalidLng = {
    name: 'Invalid Hotspot',
    description: 'Testing lng out of range',
    scamType: 'pickpocket',
    city: 'Rome',
    country: 'Italy',
    location: {
      type: 'Point',
      coordinates: [200.0, 41.9028], // Longitude 200 is illegal (> 180)
    },
    safetyAdvice: 'Be alert',
  };

  const result = validateScamEntry(invalidLng);
  assert.strictEqual(result.valid, false);
  assert.ok(result.reason.includes('Longitude'));
});

test('validateScamEntry rejects non-enum scamType', () => {
  const invalidType = {
    name: 'Invalid Type Scam',
    description: 'Test unknown scam enum',
    scamType: 'flying_carpet_fraud',
    city: 'Bangkok',
    country: 'Thailand',
    location: {
      type: 'Point',
      coordinates: [100.5018, 13.7563],
    },
    safetyAdvice: 'Watch out',
  };

  const result = validateScamEntry(invalidType);
  assert.strictEqual(result.valid, false);
  assert.ok(result.reason.includes('Invalid scamType'));
});

test('ScamHotspot model supports advisorySource and lastVerifiedAt fields', () => {
  const hotspot = new ScamHotspot({
    name: 'Chatuchak Market Pickpocket Area',
    description: 'Crowded weekend market where teams of pickpockets target bags.',
    scamType: 'pickpocket',
    severity: 'medium',
    city: 'Bangkok',
    country: 'Thailand',
    location: {
      type: 'Point',
      coordinates: [100.5502, 13.7999],
    },
    safetyAdvice: 'Wear backpacks in front and use zipped pockets.',
    advisorySource: 'https://www.gov.uk/foreign-travel-advice/thailand/safety-and-security',
    lastVerifiedAt: new Date(),
  });

  const err = hotspot.validateSync();
  assert.strictEqual(err, undefined);
  assert.strictEqual(hotspot.advisorySource, 'https://www.gov.uk/foreign-travel-advice/thailand/safety-and-security');
  assert.ok(hotspot.lastVerifiedAt instanceof Date);
});

console.log('\n--- 7. Testing Vercel Cron Config & Aggregator Handler (Phase 2) ---');

test('vercel.json specifies valid cron configuration for advisory aggregation', () => {
  const vercelPath = new URL('../vercel.json', import.meta.url);
  const raw = fs.readFileSync(vercelPath, 'utf8');
  const config = JSON.parse(raw);

  assert.ok(Array.isArray(config.crons), 'vercel.json must contain crons array');
  assert.ok(config.crons.length > 0, 'crons array must not be empty');

  const cronEntry = config.crons.find((c) => c.path === '/api/cron/aggregate-advisories');
  assert.ok(cronEntry, 'Missing /api/cron/aggregate-advisories in vercel.json crons');
  assert.ok(cronEntry.schedule, 'Cron entry must specify schedule');
  assert.strictEqual(typeof cronEntry.schedule, 'string');
});

await testAsync('aggregateHandler handles OPTIONS with 200 and CORS headers', async () => {
  const req = { method: 'OPTIONS' };
  const res = createMockRes();
  await aggregateHandler(req, res);

  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.headers['Access-Control-Allow-Origin'], '*');
});

await testAsync('aggregateHandler rejects unsupported methods (e.g. DELETE, PUT) with 405', async () => {
  const req = { method: 'DELETE' };
  const res = createMockRes();
  await aggregateHandler(req, res);

  assert.strictEqual(res.statusCode, 405);
  assert.strictEqual(res.data.success, false);
});

await testAsync('aggregateHandler returns 400 for unknown country filter', async () => {
  const req = {
    method: 'GET',
    query: { country: 'AtlantisNonExistent' },
  };
  const res = createMockRes();
  await aggregateHandler(req, res);

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.data.success, false);
  assert.ok(res.data.error.includes('AtlantisNonExistent'));
});

await testAsync('aggregateHandler enforces CRON_SECRET when configured in environment', async () => {
  const originalSecret = process.env.CRON_SECRET;
  try {
    process.env.CRON_SECRET = 'super-secret-test-token';

    // Unauthorized request
    const unauthorizedReq = {
      method: 'GET',
      headers: { authorization: 'Bearer wrong-secret' },
      query: {},
    };
    const unauthRes = createMockRes();
    await aggregateHandler(unauthorizedReq, unauthRes);

    assert.strictEqual(unauthRes.statusCode, 401);
    assert.strictEqual(unauthRes.data.success, false);
    assert.ok(unauthRes.data.error.includes('Unauthorized'));
  } finally {
    if (originalSecret === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = originalSecret;
    }
  }
});

console.log('\n--- 8. Testing TripAdvisor HTML Fetching & Gemini 3.5 Flash-Lite Extraction ---');

test('extractGeoId extracts numeric ID from diverse documentId formats', () => {
  assert.strictEqual(extractGeoId('geo:298184'), '298184');
  assert.strictEqual(extractGeoId('geo:187147'), '187147');
  assert.strictEqual(extractGeoId('187791'), '187791');
  assert.strictEqual(extractGeoId('location-geo:60763'), '60763');
  assert.strictEqual(extractGeoId(null), null);
  assert.strictEqual(extractGeoId(''), null);
});

await testAsync('fetchTripAdvisorHtml constructs valid target URL', async () => {
  const result = await fetchTripAdvisorHtml('298184');
  assert.strictEqual(
    result.url,
    'https://www.tripadvisor.com/Attractions-g298184-Activities-oa0.html'
  );
  assert.ok(result.status === 200 || result.status === 403);
});

await testAsync('attractionsHandler handles OPTIONS with 200 and CORS headers', async () => {
  const req = { method: 'OPTIONS' };
  const res = createMockRes();
  await attractionsHandler(req, res);
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.headers['Access-Control-Allow-Origin'], '*');
});

await testAsync('attractionsHandler rejects unsupported methods with 405', async () => {
  const req = { method: 'POST' };
  const res = createMockRes();
  await attractionsHandler(req, res);
  assert.strictEqual(res.statusCode, 405);
  assert.strictEqual(res.data.success, false);
});

await testAsync('attractionsHandler returns 400 when documentId is missing', async () => {
  const req = { method: 'GET', query: {} };
  const res = createMockRes();
  await attractionsHandler(req, res);
  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.data.success, false);
  assert.ok(res.data.error.includes('Missing required query parameter'));
});

await testAsync('attractionsHandler returns structured attractions with gemini-3.5-flash-lite pipeline', async () => {
  const req = {
    method: 'GET',
    query: {
      documentId: 'geo:298184',
      destination: 'Tokyo, Japan',
    },
  };
  const res = createMockRes();
  await attractionsHandler(req, res);

  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.data.success, true);
  assert.strictEqual(res.data.geoId, '298184');
  assert.strictEqual(
    res.data.url,
    'https://www.tripadvisor.com/Attractions-g298184-Activities-oa0.html'
  );
  assert.ok(Array.isArray(res.data.attractions));
  assert.ok(res.data.attractions.length > 0, 'Expected extracted attractions');

  const first = res.data.attractions[0];
  assert.ok(first.title, 'Expected attraction title');
  assert.ok(first.category, 'Expected attraction category');
});

console.log(`\n--- 9. Testing Multimodal Vision Endpoint (Scout Lens) ---`);

await testAsync('visionHandler handles OPTIONS with 200 and CORS headers', async () => {
  const req = { method: 'OPTIONS' };
  const res = createMockRes();
  await visionHandler(req, res);
  assert.strictEqual(res.statusCode, 200);
});

await testAsync('visionHandler rejects unsupported methods (e.g. GET) with 405', async () => {
  const req = { method: 'GET' };
  const res = createMockRes();
  await visionHandler(req, res);
  assert.strictEqual(res.statusCode, 405);
  assert.strictEqual(res.data.success, false);
});

await testAsync('visionHandler returns 400 when base64Image is missing', async () => {
  const req = { method: 'POST', body: {} };
  const res = createMockRes();
  await visionHandler(req, res);
  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.data.success, false);
  assert.ok(res.data.error.includes('base64Image is required'));
});

console.log(`\n--- 10. Testing Official Travel Advisories (Dynamic URL & Gemini 3.5 Flash-Lite) ---`);

test('buildAdvisoryUrl constructs dynamic URL with country of visit replacing country', () => {
  const franceUrl = buildAdvisoryUrl('France');
  assert.strictEqual(
    franceUrl,
    'https://travel.state.gov/en/international-travel/travel-advisories/france.html'
  );

  const japanUrl = buildAdvisoryUrl('Japan');
  assert.strictEqual(
    japanUrl,
    'https://travel.state.gov/en/international-travel/travel-advisories/japan.html'
  );

  const usaUrl = buildAdvisoryUrl('United States');
  assert.strictEqual(
    usaUrl,
    'https://travel.state.gov/en/international-travel/travel-advisories/united-states.html'
  );

  const australiaUrl = buildAdvisoryUrl('Australia');
  assert.strictEqual(
    australiaUrl,
    'https://travel.state.gov/en/international-travel/travel-advisories/australia.html'
  );

  const brazilUrl = buildAdvisoryUrl('Brazil');
  assert.strictEqual(
    brazilUrl,
    'https://travel.state.gov/en/international-travel/travel-advisories/brazil.html'
  );
});

test('formatCountrySlug handles spaces, accents, and aliases', () => {
  assert.strictEqual(formatCountrySlug('United States'), 'united-states');
  assert.strictEqual(formatCountrySlug('United Kingdom'), 'united-kingdom');
  assert.strictEqual(formatCountrySlug('Türkiye'), 'turkey');
  assert.strictEqual(formatCountrySlug('Czech Republic'), 'czech-republic');
  assert.strictEqual(formatCountrySlug('South Korea'), 'south-korea');
  assert.strictEqual(formatCountrySlug('New Zealand'), 'new-zealand');
});

test('resolveCountryOfVisit and findAdvisoryForDestination resolve direct country names', () => {
  const france = findAdvisoryForDestination('France');
  assert.ok(france);
  assert.strictEqual(france.country, 'France');
  assert.strictEqual(
    france.advisoryUrl,
    'https://travel.state.gov/en/international-travel/travel-advisories/france.html'
  );

  const japan = findAdvisoryForDestination('Japan');
  assert.ok(japan);
  assert.strictEqual(japan.country, 'Japan');
  assert.strictEqual(
    japan.advisoryUrl,
    'https://travel.state.gov/en/international-travel/travel-advisories/japan.html'
  );

  const mexico = findAdvisoryForDestination('Mexico');
  assert.ok(mexico);
  assert.strictEqual(mexico.country, 'Mexico');
  assert.strictEqual(
    mexico.advisoryUrl,
    'https://travel.state.gov/en/international-travel/travel-advisories/mexico.html'
  );
});

test('findAdvisoryForDestination dynamically matches cities and common aliases', () => {
  const paris = findAdvisoryForDestination('Paris');
  assert.ok(paris);
  assert.strictEqual(paris.country, 'France');
  assert.strictEqual(
    paris.advisoryUrl,
    'https://travel.state.gov/en/international-travel/travel-advisories/france.html'
  );

  const tokyo = findAdvisoryForDestination('Tokyo, Japan');
  assert.ok(tokyo);
  assert.strictEqual(tokyo.country, 'Japan');
  assert.strictEqual(
    tokyo.advisoryUrl,
    'https://travel.state.gov/en/international-travel/travel-advisories/japan.html'
  );

  const london = findAdvisoryForDestination('London, UK');
  assert.ok(london);
  assert.strictEqual(london.country, 'United Kingdom');
  assert.strictEqual(
    london.advisoryUrl,
    'https://travel.state.gov/en/international-travel/travel-advisories/united-kingdom.html'
  );

  const sydney = findAdvisoryForDestination('Sydney, Australia');
  assert.ok(sydney);
  assert.strictEqual(sydney.country, 'Australia');
  assert.strictEqual(
    sydney.advisoryUrl,
    'https://travel.state.gov/en/international-travel/travel-advisories/australia.html'
  );

  const cancun = findAdvisoryForDestination('Cancun');
  assert.ok(cancun);
  assert.strictEqual(cancun.country, 'Mexico');
});

test('findAdvisoryForDestination returns null for invalid and empty inputs', () => {
  assert.strictEqual(findAdvisoryForDestination(''), null);
  assert.strictEqual(findAdvisoryForDestination('   '), null);
  assert.strictEqual(findAdvisoryForDestination(null), null);
  assert.strictEqual(findAdvisoryForDestination(undefined), null);
});

await testAsync('fetchAdvisoryHtml safely fetches advisory URL without unhandled errors', async () => {
  const result = await fetchAdvisoryHtml('https://travel.state.gov/en/international-travel/travel-advisories/france.html');
  assert.ok(result);
  assert.strictEqual(result.url, 'https://travel.state.gov/en/international-travel/travel-advisories/france.html');
  assert.ok(typeof result.status === 'number');
  assert.ok(typeof result.isChallenge === 'boolean');
});

test('Trip model supports travelAdvisory subdocument validation', () => {
  const trip = new Trip({
    title: 'Paris Safety Tour',
    destination: 'Paris, France',
    destinationLocation: {
      type: 'Point',
      coordinates: [2.3522, 48.8566],
    },
    startDate: new Date('2025-06-01'),
    endDate: new Date('2025-06-05'),
    travelAdvisory: {
      country: 'France',
      advisoryUrl: 'https://travel.state.gov/en/international-travel/travel-advisories/france.html',
      advisoryLevel: 2,
      levelDescription: 'Level 2: Exercise Increased Caution',
      badgeColor: 'amber',
      summary: 'Exercise increased caution in France due to terrorism and civil unrest.',
      alertAreas: ['Parisian suburbs', 'Major public transit hubs'],
      keyPrecautions: ['Be aware of your surroundings', 'Follow instructions of local authorities'],
      source: 'state_gov_catalog',
      challengeDetected: true,
    },
  });

  const err = trip.validateSync();
  assert.strictEqual(err, undefined, 'Trip model with travelAdvisory should validate without errors');
  assert.strictEqual(trip.travelAdvisory.advisoryLevel, 2);
  assert.strictEqual(trip.travelAdvisory.badgeColor, 'amber');
});

await testAsync('advisoryHandler handles OPTIONS with 200 and CORS headers', async () => {
  const req = { method: 'OPTIONS' };
  const res = createMockRes();
  await advisoryHandler(req, res);
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.headers['Access-Control-Allow-Origin'], '*');
});

await testAsync('advisoryHandler rejects non-GET methods (POST, PUT, DELETE) with 405', async () => {
  const req = { method: 'POST', query: { destination: 'France' } };
  const res = createMockRes();
  await advisoryHandler(req, res);
  assert.strictEqual(res.statusCode, 405);
  assert.strictEqual(res.data.success, false);
});

await testAsync('advisoryHandler returns 400 when destination query param is missing', async () => {
  const req = { method: 'GET', query: {} };
  const res = createMockRes();
  await advisoryHandler(req, res);
  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.data.success, false);
});

await testAsync('getCountryTravelAdvisory coordinator returns structured advisory for matched country', async () => {
  const result = await getCountryTravelAdvisory({ destination: 'France' });
  assert.strictEqual(result.matched, true);
  assert.ok(result.advisory);
  assert.strictEqual(result.advisory.country, 'France');
  assert.strictEqual(
    result.advisory.advisoryUrl,
    'https://travel.state.gov/en/international-travel/travel-advisories/france.html'
  );
  assert.ok(result.advisory.advisoryLevel >= 1 && result.advisory.advisoryLevel <= 4);
  assert.ok(result.advisory.levelDescription);
  assert.ok(result.advisory.badgeColor);
  assert.ok(result.advisory.summary);
  assert.ok(Array.isArray(result.advisory.keyPrecautions));
});

console.log(`\n========================================`);
console.log(`Results: ${passedTests}/${totalTests} tests passed`);
console.log(`========================================\n`);

if (passedTests === totalTests) {
  process.exit(0);
} else {
  process.exit(1);
}

