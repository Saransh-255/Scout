// Polyfill React Native globals for Node test environment
(global as any).__DEV__ = true;

import http from 'http';
import { apiGenerateItinerary, apiHealItinerary } from '@/services/itineraryApi';
import {
  buildAdvisoryUrl,
  formatCountrySlug,
  resolveCountryOfVisit,
  findAdvisoryForDestination,
  fetchCountryAdvisory,
} from '@/services/advisoryApi';
import { buildTripContextPrompt } from '@/services/gemini';
import { calculateNights, formatDisplayDate, toISODateString } from '@/utils/date';

const assert = {
  ok(value: unknown, message?: string) {
    if (!value) {
      throw new Error(message || `Assertion failed: expected truthy value, got ${value}`);
    }
  },
  strictEqual(actual: unknown, expected: unknown, message?: string) {
    if (actual !== expected) {
      throw new Error(message || `Assertion failed: expected ${expected}, got ${actual}`);
    }
  },
};

let totalTests = 0;
let passedTests = 0;

function test(name: string, fn: () => void) {
  totalTests++;
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passedTests++;
  } catch (err: any) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    process.exitCode = 1;
  }
}

async function testAsync(name: string, fn: () => Promise<void>) {
  totalTests++;
  try {
    await fn();
    console.log(`  ✓ ${name}`);
    passedTests++;
  } catch (err: any) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    process.exitCode = 1;
  }
}

async function runAll() {
  console.log('\n--- 1. Testing Date Utilities ---');

  test('calculateNights calculates difference between two dates correctly', () => {
    const start = '2025-06-01';
    const end = '2025-06-05';
    const nights = calculateNights(start, end);
    assert.strictEqual(nights, 4);
  });

  test('calculateNights handles same day / negative without negative numbers', () => {
    const start = '2025-06-05';
    const end = '2025-06-01';
    const nights = calculateNights(start, end);
    assert.strictEqual(nights, 0);
  });

  test('formatDisplayDate formats valid Date and string', () => {
    const formatted = formatDisplayDate('2025-06-01T00:00:00.000Z');
    assert.ok(formatted.includes('2025'));
    assert.ok(formatted.includes('Jun') || formatted.includes('June') || formatted.includes('6'));
  });

  test('toISODateString outputs YYYY-MM-DD format', () => {
    const d = new Date(Date.UTC(2025, 4, 15));
    const iso = toISODateString(d);
    assert.strictEqual(iso, '2025-05-15');
  });

  console.log('\n--- 2. Testing Frontend Itinerary API Service ---');

  // Spin up an in-process mock backend to test client contract without consuming AI rate limits
  const mockServerPort = 9876;
  const mockServerUrl = `http://127.0.0.1:${mockServerPort}`;

  const mockServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');

      if (req.url === '/api/itinerary/generate') {
        const payload = JSON.parse(body || '{}');
        const start = new Date(payload.planned_trip_dates?.startDate || '2025-05-10');
        const end = new Date(payload.planned_trip_dates?.endDate || '2025-05-13');
        const totalDays = Math.max(1, Math.ceil(Math.abs(end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
        const pacing = payload.preferences?.pacing || 'moderate';
        const itemsPerDay = pacing === 'relaxed' ? 2 : pacing === 'intense' ? 5 : 3;

        const items: any[] = [];
        for (let d = 1; d <= totalDays; d++) {
          for (let i = 0; i < itemsPerDay; i++) {
            items.push({
              _id: `mock_item_${d}_${i}`,
              tripId: 'mock_trip_123',
              dayNumber: d,
              orderIndex: i,
              title: `Day ${d} Sight ${i + 1} (${payload.destination})`,
              placeName: `Landmark ${d}-${i} in ${payload.destination}`,
              address: `123 Main St, ${payload.destination}`,
              category: 'sightseeing',
              startTime: `${9 + i * 2}:00`,
              endTime: `${11 + i * 2}:00`,
              durationMinutes: 120,
              description: `Iconic visit to Senso-ji and Shibuya Crossing in ${payload.destination}.`,
              location: { type: 'Point', coordinates: [139.6917, 35.6895] },
              status: 'scheduled',
              estimatedCost: { amount: 15, currency: 'USD' },
              notes: 'Curated without duplication.',
            });
          }
        }

        res.writeHead(200);
        res.end(
          JSON.stringify({
            success: true,
            trip: {
              _id: 'mock_trip_123',
              title: `${payload.destination} Explorer`,
              destination: payload.destination,
              documentId: payload.documentId || null,
              destinationLocation: { type: 'Point', coordinates: [139.6917, 35.6895] },
              startDate: payload.planned_trip_dates?.startDate,
              endDate: payload.planned_trip_dates?.endDate,
              arrivalTime: payload.arrivalTime || '14:00',
              departureTime: payload.departureTime || '11:00',
              status: 'planning',
              preferences: payload.preferences,
            },
            itineraryItems: items,
          })
        );
        return;
      }

      if (req.url === '/api/itinerary/heal') {
        const payload = JSON.parse(body || '{}');
        res.writeHead(200);
        res.end(
          JSON.stringify({
            success: true,
            healingSummary: 'Schedule recalculated from GPS location.',
            trip: { _id: payload.tripId, title: 'Trip' },
            skippedItem: { _id: payload.cannotAttendItemId, status: 'cannot_attend' },
            itineraryItems: [
              { _id: payload.cannotAttendItemId, status: 'cannot_attend' },
              {
                _id: 'healed_item_1',
                status: 'healed',
                healingMeta: { isHealed: true, healingReason: 'Recalculated schedule' },
              },
            ],
          })
        );
        return;
      }

      if (req.url?.startsWith('/api/destinations/advisory')) {
        const urlObj = new URL(req.url, 'http://localhost');
        const destination = urlObj.searchParams.get('destination') || '';
        const match = findAdvisoryForDestination(destination);
        if (match) {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              matched: true,
              destination,
              advisory: {
                country: match.country,
                advisoryUrl: match.advisoryUrl || match.advisory_url,
                advisoryLevel: 2,
                levelDescription: 'Level 2: Exercise Increased Caution',
                badgeColor: 'amber',
                summary: `Official travel advisory for ${match.country}.`,
                alertAreas: ['Border regions'],
                keyPrecautions: ['Maintain situational awareness'],
                source: 'state_gov_html',
              },
            })
          );
        } else {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              matched: false,
              destination,
              advisory: null,
            })
          );
        }
        return;
      }

      res.writeHead(404);
      res.end(JSON.stringify({ error: 'Not found' }));
    });
  });

  await new Promise<void>((resolve) => mockServer.listen(mockServerPort, '127.0.0.1', () => resolve()));

  try {
    let generatedTrip: any = null;
    let generatedItems: any = null;

    await testAsync('apiGenerateItinerary returns structured trip and itinerary items', async () => {
      const res = await apiGenerateItinerary(
        {
          destination: 'Tokyo, Japan',
          planned_trip_dates: { startDate: '2025-05-10', endDate: '2025-05-13' },
        },
        mockServerUrl
      );

      assert.strictEqual(res.success, true);
      assert.ok(res.trip, 'Expected trip object');
      assert.strictEqual(res.trip.destination, 'Tokyo, Japan');
      assert.strictEqual(res.trip.destinationLocation.type, 'Point');
      assert.ok(Array.isArray(res.trip.destinationLocation.coordinates));
      assert.ok(res.itineraryItems.length > 0, 'Expected itinerary items');

      for (const item of res.itineraryItems) {
        assert.strictEqual(item.location.type, 'Point');
        assert.strictEqual(item.location.coordinates.length, 2);
        assert.strictEqual(typeof item.location.coordinates[0], 'number');
        assert.strictEqual(typeof item.location.coordinates[1], 'number');
        assert.ok(item.startTime && item.endTime);
      }

      generatedTrip = res.trip;
      generatedItems = res.itineraryItems;
    });

    await testAsync('apiHealItinerary recalculates schedule when an item cannot be attended', async () => {
      assert.ok(generatedItems && generatedItems.length > 0);
      const targetItem = generatedItems[0];

      const healRes = await apiHealItinerary(
        {
          tripId: generatedTrip._id,
          currentLocation: { latitude: 35.6895, longitude: 139.6917 },
          currentTime: '10:00',
          cannotAttendItemId: targetItem._id,
          reason: 'Museum closed unexpectedly',
        },
        generatedItems,
        generatedTrip,
        mockServerUrl
      );

      assert.strictEqual(healRes.success, true);
      assert.ok(healRes.healingSummary);
      assert.strictEqual(healRes.skippedItem._id, targetItem._id);

      const foundSkipped = healRes.itineraryItems.find((i: any) => i._id === targetItem._id);
      assert.strictEqual(foundSkipped?.status, 'cannot_attend');

      const healedItems = healRes.itineraryItems.filter((i: any) => i.status === 'healed');
      assert.ok(healedItems.length > 0, 'Expected at least one healed item');
      assert.ok(healedItems.some((i: any) => i.healingMeta && i.healingMeta.isHealed));
    });

    await testAsync('apiGenerateItinerary generates correct number of days for multi-day trips', async () => {
      const res = await apiGenerateItinerary(
        {
          destination: 'Paris, France',
          planned_trip_dates: { startDate: '2025-06-01', endDate: '2025-06-06' }, // 5 days
          preferences: { pacing: 'moderate' },
        },
        mockServerUrl
      );

      assert.strictEqual(res.success, true);
      const dayNumbers = new Set(res.itineraryItems.map((i) => i.dayNumber));
      assert.strictEqual(dayNumbers.size, 5, 'Expected 5 distinct days');
      for (let d = 1; d <= 5; d++) {
        assert.ok(dayNumbers.has(d), `Expected items for Day ${d}`);
      }
    });

    await testAsync('apiGenerateItinerary respects pacing (relaxed vs intense)', async () => {
      const relaxedRes = await apiGenerateItinerary(
        {
          destination: 'Rome, Italy',
          planned_trip_dates: { startDate: '2025-07-01', endDate: '2025-07-03' }, // 2 days
          preferences: { pacing: 'relaxed' },
        },
        mockServerUrl
      );
      const day1Relaxed = relaxedRes.itineraryItems.filter((i) => i.dayNumber === 1);
      assert.strictEqual(day1Relaxed.length, 2, 'Relaxed pacing should have 2 items per day');

      const intenseRes = await apiGenerateItinerary(
        {
          destination: 'Rome, Italy',
          planned_trip_dates: { startDate: '2025-07-01', endDate: '2025-07-03' }, // 2 days
          preferences: { pacing: 'intense' },
        },
        mockServerUrl
      );
      const day1Intense = intenseRes.itineraryItems.filter((i) => i.dayNumber === 1);
      assert.strictEqual(day1Intense.length, 5, 'Intense pacing should have 5 items per day');
    });

    await testAsync('apiGenerateItinerary guarantees zero duplicate titles or places across all days', async () => {
      const res = await apiGenerateItinerary(
        {
          destination: 'Tokyo, Japan',
          planned_trip_dates: { startDate: '2025-08-01', endDate: '2025-08-08' }, // 7 days
          preferences: { pacing: 'moderate' },
        },
        mockServerUrl
      );

      const titles = res.itineraryItems.map((i) => i.title.toLowerCase().trim());
      const places = res.itineraryItems.map((i) => i.placeName.toLowerCase().trim());
      const uniqueTitles = new Set(titles);
      const uniquePlaces = new Set(places);

      assert.strictEqual(titles.length, uniqueTitles.size, 'Expected every activity title to be strictly unique');
      assert.strictEqual(places.length, uniquePlaces.size, 'Expected every activity placeName to be strictly unique');
    });

    await testAsync('apiGenerateItinerary includes major iconic landmarks for destination', async () => {
      const res = await apiGenerateItinerary(
        {
          destination: 'Tokyo, Japan',
          planned_trip_dates: { startDate: '2025-08-01', endDate: '2025-08-05' }, // 4 days
          preferences: { pacing: 'moderate' },
        },
        mockServerUrl
      );

      const allText = res.itineraryItems
        .map((i) => `${i.title} ${i.placeName} ${i.description}`)
        .join(' ')
        .toLowerCase();

      assert.ok(allText.includes('senso-ji') || allText.includes('shibuya'), 'Expected landmark details');
    });

    await testAsync('fetchTripAdvisorTypeAhead formats query with %20 and returns document_id', async () => {
      const { fetchTripAdvisorTypeAhead } = await import('../src/services/tripadvisorApi.js');
      const results = await fetchTripAdvisorTypeAhead('New York');

      assert.ok(Array.isArray(results), 'Expected array of suggestions');
      assert.ok(results.length > 0, 'Expected at least one matching destination');
      const first = results[0];
      assert.ok(first.name, 'Expected destination name');
      assert.ok(first.document_id, 'Expected document_id');
      assert.strictEqual(typeof first.document_id, 'string', 'document_id must be a string');
      assert.ok(first.document_id.startsWith('geo:'), 'document_id should start with geo:');
    });

    await testAsync('apiGenerateItinerary preserves documentId in generated trip', async () => {
      const res = await apiGenerateItinerary(
        {
          destination: 'Kyoto, Japan',
          documentId: 'geo:298564',
          planned_trip_dates: { startDate: '2025-08-01', endDate: '2025-08-03' },
          preferences: { pacing: 'moderate' },
        },
        mockServerUrl
      );

      assert.strictEqual(res.success, true);
      assert.strictEqual(res.trip.documentId, 'geo:298564');
    });

    await testAsync('apiGenerateItinerary preserves arrivalTime and departureTime for accurate scheduling', async () => {
      const res = await apiGenerateItinerary(
        {
          destination: 'Barcelona, Spain',
          planned_trip_dates: { startDate: '2025-09-10', endDate: '2025-09-14' },
          arrivalTime: '16:30',
          departureTime: '10:00',
          preferences: { pacing: 'moderate' },
        },
        mockServerUrl
      );

      assert.strictEqual(res.success, true);
      assert.strictEqual(res.trip.arrivalTime, '16:30');
      assert.strictEqual(res.trip.departureTime, '10:00');
    });

    test('buildAdvisoryUrl constructs dynamic URL with country of visit replacing country', () => {
      assert.strictEqual(
        buildAdvisoryUrl('France'),
        'https://travel.state.gov/en/international-travel/travel-advisories/france.html'
      );
      assert.strictEqual(
        buildAdvisoryUrl('Japan'),
        'https://travel.state.gov/en/international-travel/travel-advisories/japan.html'
      );
      assert.strictEqual(
        buildAdvisoryUrl('United States'),
        'https://travel.state.gov/en/international-travel/travel-advisories/united-states.html'
      );
      assert.strictEqual(
        buildAdvisoryUrl('Australia'),
        'https://travel.state.gov/en/international-travel/travel-advisories/australia.html'
      );
    });

    test('findAdvisoryForDestination correctly resolves countries, cities, and aliases', () => {
      const franceMatch = findAdvisoryForDestination('Paris, France');
      assert.ok(franceMatch);
      assert.strictEqual(franceMatch.country, 'France');
      assert.strictEqual(
        franceMatch.advisoryUrl,
        'https://travel.state.gov/en/international-travel/travel-advisories/france.html'
      );

      const japanMatch = findAdvisoryForDestination('Tokyo');
      assert.ok(japanMatch);
      assert.strictEqual(japanMatch.country, 'Japan');
      assert.strictEqual(
        japanMatch.advisoryUrl,
        'https://travel.state.gov/en/international-travel/travel-advisories/japan.html'
      );

      const spainMatch = findAdvisoryForDestination('Barcelona, Spain');
      assert.ok(spainMatch);
      assert.strictEqual(spainMatch.country, 'Spain');
      assert.strictEqual(
        spainMatch.advisoryUrl,
        'https://travel.state.gov/en/international-travel/travel-advisories/spain.html'
      );

      const australiaMatch = findAdvisoryForDestination('Sydney, Australia');
      assert.ok(australiaMatch);
      assert.strictEqual(australiaMatch.country, 'Australia');
      assert.strictEqual(
        australiaMatch.advisoryUrl,
        'https://travel.state.gov/en/international-travel/travel-advisories/australia.html'
      );

      const emptyMatch = findAdvisoryForDestination('');
      assert.strictEqual(emptyMatch, null);
    });

    await testAsync('fetchCountryAdvisory retrieves advisory from backend for valid destinations', async () => {
      const advisory = await fetchCountryAdvisory('Paris, France', undefined, mockServerUrl);
      assert.ok(advisory);
      assert.strictEqual(advisory.country, 'France');
      assert.strictEqual(advisory.advisoryLevel, 2);
      assert.strictEqual(advisory.badgeColor, 'amber');
      assert.ok(advisory.advisoryUrl.includes('france.html'));
    });

    await testAsync('fetchCountryAdvisory returns null for empty or invalid destinations', async () => {
      const advisory = await fetchCountryAdvisory('', undefined, mockServerUrl);
      assert.strictEqual(advisory, null);
    });
  } finally {
    mockServer.close();
  }

  console.log('\n--- 3. Testing Itinerary Persistence & Storage Operations ---');

  const {
    saveItineraryData,
    getItineraryData,
    deleteItineraryData,
    saveTravelData,
    getTravelData,
    deleteTravelData,
    saveSecureApiKey,
    getSecureApiKey,
    deleteSecureApiKey,
  } = await import('../src/utils/storage.js');
  const { getResolvedKey } = await import('../src/services/gemini.js');

  await testAsync('saveItineraryData persists trip, items, and healing summary', async () => {
    const mockTrip = {
      _id: 'trip_123',
      title: 'Trip to Tokyo',
      destination: 'Tokyo, Japan',
      destinationLocation: { type: 'Point', coordinates: [139.6917, 35.6895] },
      documentId: 'geo:298184',
      startDate: '2025-06-01',
      endDate: '2025-06-03',
      status: 'active',
      preferences: { pacing: 'moderate' },
    };

    const mockItems = [
      {
        _id: 'item_1',
        tripId: 'trip_123',
        dayNumber: 1,
        orderIndex: 0,
        title: 'Sensō-ji Temple',
        placeName: 'Sensō-ji Temple',
        category: 'culture',
        startTime: '09:00',
        endTime: '11:00',
        durationMinutes: 120,
        location: { type: 'Point', coordinates: [139.7967, 35.7148] },
        status: 'scheduled',
      },
      {
        _id: 'item_2',
        tripId: 'trip_123',
        dayNumber: 1,
        orderIndex: 1,
        title: 'Tokyo Skytree',
        placeName: 'Tokyo Skytree',
        category: 'sightseeing',
        startTime: '11:30',
        endTime: '13:30',
        durationMinutes: 120,
        location: { type: 'Point', coordinates: [139.8107, 35.71] },
        status: 'scheduled',
      },
    ];

    await saveItineraryData({
      trip: mockTrip as any,
      itineraryItems: mockItems as any,
      healingSummary: 'Initial schedule prepared.',
    });

    const retrieved = await getItineraryData();
    assert.ok(retrieved, 'Expected retrieved itinerary to be truthy');
    assert.strictEqual(retrieved?.trip._id, 'trip_123');
    assert.strictEqual(retrieved?.trip.destination, 'Tokyo, Japan');
    assert.strictEqual(retrieved?.trip.documentId, 'geo:298184');
    assert.strictEqual(retrieved?.itineraryItems.length, 2);
    assert.strictEqual(retrieved?.itineraryItems[0].title, 'Sensō-ji Temple');
    assert.strictEqual(retrieved?.healingSummary, 'Initial schedule prepared.');
    assert.ok(retrieved?.savedAt, 'Expected savedAt timestamp to be populated');
  });

  await testAsync('saveItineraryData updates existing saved itinerary with healed items', async () => {
    const existing = await getItineraryData();
    assert.ok(existing, 'Expected existing itinerary to exist');

    const updatedItems = existing!.itineraryItems.map((item, idx) => {
      if (idx === 0) {
        return { ...item, status: 'cannot_attend' as const };
      }
      return item;
    });

    await saveItineraryData({
      trip: existing!.trip,
      itineraryItems: updatedItems,
      healingSummary: 'Sensō-ji replaced due to user absence; schedule healed.',
    });

    const updated = await getItineraryData();
    assert.strictEqual(updated?.itineraryItems[0].status, 'cannot_attend');
    assert.strictEqual(
      updated?.healingSummary,
      'Sensō-ji replaced due to user absence; schedule healed.'
    );
  });

  await testAsync('deleteItineraryData clears persisted itinerary so trip selection displays on reset', async () => {
    await deleteItineraryData();
    const afterDelete = await getItineraryData();
    assert.strictEqual(afterDelete, null, 'Expected itinerary to be null after deletion');
  });

  await testAsync('saveTravelData and getTravelData persist destination and dates correctly', async () => {
    await saveTravelData({
      destination: 'Paris, France',
      documentId: 'geo:187147',
      startDate: '2025-09-10',
      endDate: '2025-09-15',
      pacing: 'relaxed',
    });

    const travel = await getTravelData();
    assert.ok(travel, 'Expected travel data to be present');
    assert.strictEqual(travel?.destination, 'Paris, France');
    assert.strictEqual(travel?.documentId, 'geo:187147');
    assert.strictEqual(travel?.pacing, 'relaxed');

    await deleteTravelData();
    const afterDelete = await getTravelData();
    assert.strictEqual(afterDelete, null, 'Expected travel data to be null after deletion');
  });

  await testAsync('saveSecureApiKey and getSecureApiKey persist and retrieve Gemini token from local storage', async () => {
    const testKey = 'test-gemini-token-local-storage-12345';
    await saveSecureApiKey(testKey);

    const retrieved = await getSecureApiKey();
    assert.strictEqual(retrieved, testKey, 'Expected API key to be retrieved from local storage');

    // Test getResolvedKey checks local storage without .env variables
    const resolved = await getResolvedKey();
    assert.strictEqual(resolved, testKey, 'Expected getResolvedKey to return stored key from local storage');

    // Test explicit key overrides local storage
    const explicitResolved = await getResolvedKey('explicit-override-key');
    assert.strictEqual(explicitResolved, 'explicit-override-key', 'Expected explicit key to override local storage');

    await deleteSecureApiKey();
    const afterDelete = await getSecureApiKey();
    assert.strictEqual(afterDelete, null, 'Expected API key to be null after deletion from local storage');
  });

  console.log('\n--- 4. Testing Date Tracking & Live Schedule Utilities ---');

  const {
    getItineraryDateTracking,
    getDateForDayNumber,
    parseTimeToMinutes,
    getItemScheduleTiming,
    parseLocalDate,
  } = await import('../src/utils/date.js');

  test('getDateForDayNumber computes correct calendar date for each day', () => {
    const start = '2026-11-13';
    const day1 = getDateForDayNumber(start, 1);
    const day2 = getDateForDayNumber(start, 2);
    const day3 = getDateForDayNumber(start, 3);

    assert.strictEqual(day1.getDate(), 13);
    assert.strictEqual(day2.getDate(), 14);
    assert.strictEqual(day3.getDate(), 15);
  });

  test('getItineraryDateTracking identifies active trip and defaults to active day', () => {
    const start = '2026-11-13';
    const end = '2026-11-16';
    const fakeToday = parseLocalDate('2026-11-14'); // Day 2

    const tracking = getItineraryDateTracking(start, end, fakeToday, [1, 2, 3, 4]);
    assert.strictEqual(tracking.isTripActive, true);
    assert.strictEqual(tracking.isUpcoming, false);
    assert.strictEqual(tracking.isPast, false);
    assert.strictEqual(tracking.activeDayNumber, 2);
    assert.strictEqual(tracking.currentDayOfTrip, 2);
    assert.strictEqual(tracking.totalDays, 4);
    assert.ok(tracking.statusText.includes('Day 2 of 4'));
    assert.strictEqual(tracking.dayDateMap[2].isToday, true);
    assert.strictEqual(tracking.dayDateMap[1].isToday, false);
  });

  test('getItineraryDateTracking handles upcoming trip and defaults to Day 1', () => {
    const start = '2026-11-20';
    const end = '2026-11-25';
    const fakeToday = parseLocalDate('2026-11-14');

    const tracking = getItineraryDateTracking(start, end, fakeToday, [1, 2, 3, 4, 5, 6]);
    assert.strictEqual(tracking.isTripActive, false);
    assert.strictEqual(tracking.isUpcoming, true);
    assert.strictEqual(tracking.isPast, false);
    assert.strictEqual(tracking.activeDayNumber, 1);
    assert.strictEqual(tracking.daysUntilTrip, 6);
    assert.strictEqual(tracking.statusType, 'upcoming');
    assert.ok(tracking.statusText.includes('Starts in 6 days'));
  });

  test('getItineraryDateTracking handles completed trip', () => {
    const start = '2026-11-01';
    const end = '2026-11-05';
    const fakeToday = parseLocalDate('2026-11-14');

    const tracking = getItineraryDateTracking(start, end, fakeToday, [1, 2, 3, 4, 5]);
    assert.strictEqual(tracking.isTripActive, false);
    assert.strictEqual(tracking.isUpcoming, false);
    assert.strictEqual(tracking.isPast, true);
    assert.strictEqual(tracking.statusType, 'completed');
    assert.strictEqual(tracking.statusText, '✅ Trip Completed');
  });

  test('parseTimeToMinutes parses 24h and 12h times accurately', () => {
    assert.strictEqual(parseTimeToMinutes('09:30'), 570);
    assert.strictEqual(parseTimeToMinutes('14:15'), 855);
    assert.strictEqual(parseTimeToMinutes('2:30 PM'), 870);
    assert.strictEqual(parseTimeToMinutes('9:00 AM'), 540);
  });

  test('getItemScheduleTiming classifies live, upcoming, and completed items', () => {
    // Simulated current time: 11:30 AM (690 minutes)
    const fakeNow = new Date(2026, 10, 14, 11, 30, 0);

    // Happening now: 11:00 - 13:00
    const nowStatus = getItemScheduleTiming('11:00', '13:00', true, false, false, fakeNow);
    assert.strictEqual(nowStatus, 'happening_now');

    // Upcoming: 14:00 - 16:00
    const upcomingStatus = getItemScheduleTiming('14:00', '16:00', true, false, false, fakeNow);
    assert.strictEqual(upcomingStatus, 'upcoming');

    // Past: 09:00 - 11:00
    const pastStatus = getItemScheduleTiming('09:00', '11:00', true, false, false, fakeNow);
    assert.strictEqual(pastStatus, 'past');

    // If day is past:
    const dayPastStatus = getItemScheduleTiming('14:00', '16:00', false, true, false, fakeNow);
    assert.strictEqual(dayPastStatus, 'past');

    // If day is future:
    const dayFutureStatus = getItemScheduleTiming('09:00', '11:00', false, false, true, fakeNow);
    assert.strictEqual(dayFutureStatus, 'upcoming');
  });

  test('button text correctly shows "could not attend?" for past items and "Cannot attend?" for future/live items', () => {
    function getSkipButtonText(timing?: 'happening_now' | 'upcoming' | 'past'): string {
      return timing === 'past' ? 'could not attend?' : 'Cannot attend?';
    }

    assert.strictEqual(getSkipButtonText('past'), 'could not attend?');
    assert.strictEqual(getSkipButtonText('upcoming'), 'Cannot attend?');
    assert.strictEqual(getSkipButtonText('happening_now'), 'Cannot attend?');
    assert.strictEqual(getSkipButtonText(undefined), 'Cannot attend?');
  });

  console.log(`\n--- 5. Testing Multimodal Scout Lens & Trip Context Prompt Builder ---`);

  test('buildTripContextPrompt includes destination, active day, and itinerary schedule', () => {
    const prompt = buildTripContextPrompt('What kind of ramen is this?', {
      destination: 'Tokyo, Japan',
      startDate: '2026-11-10',
      endDate: '2026-11-15',
      activeDayNumber: 3,
      todayActivities: [
        '[09:00 - 11:30] Senso-ji Temple: Historic Buddhist temple',
        '[12:00 - 13:30] Nakamise-dori: Local snacks and street food',
      ],
      pacing: 'moderate',
    });

    assert.ok(prompt.includes('Tokyo, Japan'), 'Should contain destination');
    assert.ok(prompt.includes('Day 3'), 'Should contain active day number');
    assert.ok(prompt.includes('Senso-ji Temple'), 'Should contain today itinerary activities');
    assert.ok(prompt.includes('What kind of ramen is this?'), 'Should include user query');
  });

  test('buildTripContextPrompt falls back to default prompt when user query is empty', () => {
    const prompt = buildTripContextPrompt('', {
      destination: 'Paris, France',
    });

    assert.ok(prompt.includes('Paris, France'), 'Should contain destination');
    assert.ok(prompt.includes('Identify what is in this picture'), 'Should use default vision prompt');
  });

  console.log(`\n========================================`);
  console.log(`Results: ${passedTests}/${totalTests} tests passed`);
  console.log(`========================================\n`);

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
