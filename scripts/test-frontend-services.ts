// Polyfill React Native globals for Node test environment
(global as any).__DEV__ = true;

import { apiGenerateItinerary, apiHealItinerary } from '@/services/itineraryApi';
import {
  buildAdvisoryUrl,
  formatCountrySlug,
  resolveCountryOfVisit,
  findAdvisoryForDestination,
  fetchCountryAdvisory,
} from '@/services/advisoryApi';
import {
  buildChatItineraryContextPrompt,
  buildChatItinerarySystemInstruction,
  buildTripContextPrompt,
  getResolvedKey,
  healItineraryWithGemini,
  normalizeHotelItem,
  sendChatMessage,
} from '@/services/gemini';
import { calculateNights, formatDisplayDate, toISODateString } from '@/utils/date';
import {
  deleteItineraryData,
  deleteSecureApiKey,
  deleteTravelData,
  getItineraryData,
  getSecureApiKey,
  getTravelData,
  saveItineraryData,
  saveSecureApiKey,
  saveTravelData,
} from '@/utils/storage';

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

  const originalFetch = global.fetch;
  const mockApiKey = 'mock-gemini-key-frontend-tests';
  await saveSecureApiKey(mockApiKey);

  (global as any).fetch = async (url: string | URL | Request, init?: any) => {
    const urlStr = typeof url === 'string' ? url : (url as any).url || url.toString();
    if (urlStr.includes('generativelanguage.googleapis.com')) {
      const bodyObj = typeof init?.body === 'string' ? JSON.parse(init.body) : {};
      const prompt = bodyObj.contents?.[0]?.parts?.[0]?.text || '';

      if (prompt.includes('expert travel itinerary planner') || prompt.includes('itinerary for')) {
        const destMatch = prompt.match(/itinerary for "([^"]+)"/i);
        const destination = destMatch ? destMatch[1] : 'Destination';
        const docMatch = prompt.match(/Document ID \(TripAdvisor reference\):\s*"([^"]+)"/i);
        const documentId = docMatch && docMatch[1] !== 'unspecified' ? docMatch[1] : null;
        const daysMatch = prompt.match(/Travel Dates:.*\((\d+) days\)/i) || prompt.match(/(\d+)-day/i);
        const totalDays = daysMatch ? parseInt(daysMatch[1], 10) : 3;
        const pacingMatch = prompt.match(/Pacing:\s*(\w+)/i);
        const pacing = pacingMatch ? pacingMatch[1] : 'moderate';
        const arrivalMatch = prompt.match(/Arrival Time on Day 1:\s*([0-9:]+)/i);
        const arrivalTime = arrivalMatch ? arrivalMatch[1] : '14:00';
        const departureMatch = prompt.match(/Departure Hour on Day \d+ \(Final Day\):\s*([0-9:]+)/i);
        const departureTime = departureMatch ? departureMatch[1] : '11:00';

        const itemsPerDay = pacing === 'relaxed' ? 2 : pacing === 'intense' ? 5 : 3;
        const items: any[] = [];

        for (let d = 1; d <= totalDays; d++) {
          for (let i = 0; i < itemsPerDay; i++) {
            let startH = 9 + i * 2;
            let endH = 11 + i * 2;
            if (d === 1) {
              const [arrH] = arrivalTime.split(':').map(Number);
              startH = Math.max(startH, (arrH || 14) + 1 + i * 2);
              endH = startH + 2;
            }
            if (d === totalDays) {
              const [depH] = departureTime.split(':').map(Number);
              if (depH && depH <= 12) {
                startH = 7 + i;
                endH = startH + 1;
              }
            }
            const startTime = `${String(Math.min(22, startH)).padStart(2, '0')}:00`;
            const endTime = `${String(Math.min(23, endH)).padStart(2, '0')}:00`;

            let title = `Day ${d} Sight ${i + 1} (${destination})`;
            let placeName = `Landmark ${d}-${i} in ${destination}`;
            let description = `Iconic visit to ${placeName}.`;
            let category = 'sightseeing';

            if (destination.includes('Tokyo')) {
              if (d === 1 && i === 0) {
                title = 'Explore Sensō-ji Temple';
                placeName = 'Sensō-ji Temple';
                description = 'Historic Buddhist temple in Asakusa.';
              } else if (d === 1 && i === 1) {
                title = 'Experience Shibuya Crossing';
                placeName = 'Shibuya Crossing';
                description = 'World-famous scramble crossing.';
              }
            } else if (destination.includes('HotelTest') && d === 1 && i === 0) {
              // Simulate model guessing a hotel name
              title = 'Check-in at London Hilton Hotel';
              placeName = 'London Hilton Hotel';
              description = 'Check in at the Hilton hotel and relax.';
              category = 'lodging';
            }

            items.push({
              dayNumber: d,
              orderIndex: i,
              title,
              placeName,
              address: `123 Main St, ${destination}`,
              category,
              startTime,
              endTime,
              durationMinutes: 120,
              description,
              cost: 15,
              notes: 'Curated without duplication.',
              location: { type: 'Point', coordinates: [139.6917, 35.6895] },
            });
          }
        }

        const candidateJson = JSON.stringify({
          tripTitle: `${destination} Explorer`,
          summary: `Curated trip to ${destination}.`,
          destinationLocation: { type: 'Point', coordinates: [139.6917, 35.6895] },
          itineraryItems: items,
        });

        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ text: candidateJson }],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (prompt.includes('expert government travel safety') || prompt.includes('Travel Advisories')) {
        const countryMatch = prompt.match(/Advisory Country of Visit:\s*"([^"]+)"/i);
        const country = countryMatch ? countryMatch[1] : 'France';
        const urlMatch = prompt.match(/Official Advisory URL:\s*"([^"]+)"/i);
        const advisoryUrl = urlMatch ? urlMatch[1] : `https://travel.state.gov/en/international-travel/travel-advisories/${country.toLowerCase()}.html`;

        const candidateJson = JSON.stringify({
          country,
          advisoryUrl,
          advisoryLevel: country === 'France' ? 2 : 1,
          levelDescription: country === 'France' ? 'Level 2: Exercise Increased Caution' : 'Level 1: Exercise Normal Precautions',
          badgeColor: country === 'France' ? 'amber' : 'green',
          summary: `Official travel advisory for ${country}.`,
          alertAreas: ['Border regions'],
          keyPrecautions: ['Maintain situational awareness'],
          source: 'state_gov_catalog',
        });

        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ text: candidateJson }],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    return originalFetch(url, init);
  };

  try {
    let generatedTrip: any = null;
    let generatedItems: any = null;

    test('normalizeHotelItem normalizes guessed hotel names to Hotel and keeps category lodging', () => {
      const lodgingItem = normalizeHotelItem({
        title: 'Check-in at Tokyo Marriott Hotel',
        placeName: 'Tokyo Marriott Hotel',
        address: '4-7-36 Kitashinagawa, Shinagawa City, Tokyo',
        category: 'lodging',
        description: 'Check in at the Marriott Hotel and unpack bags.',
      });
      assert.strictEqual(lodgingItem.placeName, 'Hotel');
      assert.strictEqual(lodgingItem.title, 'Hotel Check-in');
      assert.strictEqual(lodgingItem.address, 'Hotel');
      assert.strictEqual(lodgingItem.category, 'lodging');

      const checkoutItem = normalizeHotelItem({
        title: 'Check-out from Hilton Paris Opera',
        placeName: 'Hilton Paris Opera',
        address: '108 Rue Saint-Lazare, Paris',
        category: 'lodging',
      });
      assert.strictEqual(checkoutItem.placeName, 'Hotel');
      assert.strictEqual(checkoutItem.title, 'Hotel Check-out');
      assert.strictEqual(checkoutItem.address, 'Hotel');

      // Non-hotel activity must NOT be modified
      const landmark = normalizeHotelItem({
        title: 'Visit Senso-ji Temple',
        placeName: 'Senso-ji Temple',
        address: 'Asakusa, Tokyo',
        category: 'sightseeing',
      });
      assert.strictEqual(landmark.placeName, 'Senso-ji Temple');
      assert.strictEqual(landmark.title, 'Visit Senso-ji Temple');
    });

    await testAsync('apiGenerateItinerary returns structured trip and itinerary items', async () => {
      const res = await apiGenerateItinerary({
        destination: 'Tokyo, Japan',
        planned_trip_dates: { startDate: '2025-05-10', endDate: '2025-05-13' },
      });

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
        generatedTrip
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
      const res = await apiGenerateItinerary({
        destination: 'Paris, France',
        planned_trip_dates: { startDate: '2025-06-01', endDate: '2025-06-06' }, // 5 days
        preferences: { pacing: 'moderate' },
      });

      assert.strictEqual(res.success, true);
      const dayNumbers = new Set(res.itineraryItems.map((i) => i.dayNumber));
      assert.strictEqual(dayNumbers.size, 5, 'Expected 5 distinct days');
      for (let d = 1; d <= 5; d++) {
        assert.ok(dayNumbers.has(d), `Expected items for Day ${d}`);
      }
    });

    await testAsync('apiGenerateItinerary respects pacing (relaxed vs intense)', async () => {
      const relaxedRes = await apiGenerateItinerary({
        destination: 'Rome, Italy',
        planned_trip_dates: { startDate: '2025-07-01', endDate: '2025-07-03' }, // 2 days
        preferences: { pacing: 'relaxed' },
      });
      const day1Relaxed = relaxedRes.itineraryItems.filter((i) => i.dayNumber === 1);
      assert.strictEqual(day1Relaxed.length, 2, 'Relaxed pacing should have 2 items per day');

      const intenseRes = await apiGenerateItinerary({
        destination: 'Rome, Italy',
        planned_trip_dates: { startDate: '2025-07-01', endDate: '2025-07-03' }, // 2 days
        preferences: { pacing: 'intense' },
      });
      const day1Intense = intenseRes.itineraryItems.filter((i) => i.dayNumber === 1);
      assert.strictEqual(day1Intense.length, 5, 'Intense pacing should have 5 items per day');
    });

    await testAsync('apiGenerateItinerary guarantees zero duplicate titles or places across all days', async () => {
      const res = await apiGenerateItinerary({
        destination: 'Tokyo, Japan',
        planned_trip_dates: { startDate: '2025-08-01', endDate: '2025-08-08' }, // 7 days
        preferences: { pacing: 'moderate' },
      });

      const titles = res.itineraryItems.map((i) => i.title.toLowerCase().trim());
      const places = res.itineraryItems.map((i) => i.placeName.toLowerCase().trim());
      const uniqueTitles = new Set(titles);
      const uniquePlaces = new Set(places);

      assert.strictEqual(titles.length, uniqueTitles.size, 'Expected every activity title to be strictly unique');
      assert.strictEqual(places.length, uniquePlaces.size, 'Expected every activity placeName to be strictly unique');
    });

    await testAsync('apiGenerateItinerary includes major iconic landmarks for destination', async () => {
      const res = await apiGenerateItinerary({
        destination: 'Tokyo, Japan',
        planned_trip_dates: { startDate: '2025-08-01', endDate: '2025-08-05' }, // 4 days
        preferences: { pacing: 'moderate' },
      });

      const allText = res.itineraryItems
        .map((i) => `${i.title} ${i.placeName} ${i.description}`)
        .join(' ')
        .toLowerCase();

      assert.ok(allText.includes('senso-ji') || allText.includes('shibuya'), 'Expected landmark details');
    });

    await testAsync('apiGenerateItinerary sanitizes guessed hotel names to Hotel', async () => {
      const res = await apiGenerateItinerary({
        destination: 'London, UK (HotelTest)',
        planned_trip_dates: { startDate: '2025-08-01', endDate: '2025-08-03' },
      });

      const hotelItem = res.itineraryItems.find((i) => i.category === 'lodging');
      assert.ok(hotelItem, 'Expected lodging item');
      assert.strictEqual(hotelItem.placeName, 'Hotel');
      assert.strictEqual(hotelItem.title, 'Hotel Check-in');
      assert.strictEqual(hotelItem.address, 'Hotel');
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
      const res = await apiGenerateItinerary({
        destination: 'Kyoto, Japan',
        documentId: 'geo:298564',
        planned_trip_dates: { startDate: '2025-08-01', endDate: '2025-08-03' },
        preferences: { pacing: 'moderate' },
      });

      assert.strictEqual(res.success, true);
      assert.strictEqual(res.trip.documentId, 'geo:298564');
    });

    await testAsync('apiGenerateItinerary preserves arrivalTime and departureTime for accurate scheduling', async () => {
      const res = await apiGenerateItinerary({
        destination: 'Barcelona, Spain',
        planned_trip_dates: { startDate: '2025-09-10', endDate: '2025-09-14' },
        arrivalTime: '16:30',
        departureTime: '10:00',
        preferences: { pacing: 'moderate' },
      });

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

    await testAsync('fetchCountryAdvisory retrieves advisory directly via built-in Gemini extraction for valid destinations', async () => {
      const advisory = await fetchCountryAdvisory('Paris, France');
      assert.ok(advisory);
      assert.strictEqual(advisory.country, 'France');
      assert.strictEqual(advisory.advisoryLevel, 2);
      assert.strictEqual(advisory.badgeColor, 'amber');
      assert.ok(advisory.advisoryUrl.includes('france.html'));
    });

    await testAsync('fetchCountryAdvisory returns null for empty or invalid destinations', async () => {
      const advisory = await fetchCountryAdvisory('');
      assert.strictEqual(advisory, null);
    });
  } finally {
    (global as any).fetch = originalFetch;
    await deleteSecureApiKey();
  }

  console.log('\n--- 3. Testing Itinerary Persistence & Storage Operations ---');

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

  console.log(`\n--- 6. Testing Scout Chat Exact Itinerary & Travel Context Prompt Builder ---`);

  const mockTripData: any = {
    _id: 'trip_kyoto_1',
    destination: 'Kyoto, Japan',
    title: 'Kyoto Cultural Odyssey',
    aiSummary: 'A 3-day deep dive into historic temples and gardens.',
    startDate: '2026-11-15',
    endDate: '2026-11-17',
    arrivalTime: '14:30',
    departureTime: '11:00',
    preferences: {
      pacing: 'moderate',
      interests: ['Temples', 'Tea Ceremonies', 'Local Cuisine'],
    },
    travelAdvisory: {
      country: 'Japan',
      advisoryLevel: 1,
      levelDescription: 'Level 1: Exercise Normal Precautions',
      summary: 'Japan is generally safe with low crime rates.',
      alertAreas: [],
      keyPrecautions: ['Keep copies of travel documents'],
      advisoryUrl: 'https://travel.state.gov/en/international-travel/travel-advisories/japan.html',
    },
  };

  const mockItineraryItems: any[] = [
    {
      _id: 'item_1',
      dayNumber: 1,
      orderIndex: 0,
      title: 'Hotel Check-in',
      placeName: 'Hotel',
      category: 'lodging',
      startTime: '15:00',
      endTime: '16:00',
      description: 'Check in at the hotel.',
    },
    {
      _id: 'item_2',
      dayNumber: 1,
      orderIndex: 1,
      title: 'Gion Evening Walk',
      placeName: 'Gion District',
      category: 'sightseeing',
      startTime: '17:00',
      endTime: '19:00',
      description: 'Stroll through lantern-lit historic alleys.',
    },
    {
      _id: 'item_3',
      dayNumber: 2,
      orderIndex: 0,
      title: 'Kinkaku-ji Temple Visit',
      placeName: 'Kinkaku-ji',
      category: 'culture',
      startTime: '09:00',
      endTime: '11:00',
      description: 'Visit the Golden Pavilion.',
    },
    {
      _id: 'item_4',
      dayNumber: 2,
      orderIndex: 1,
      title: 'Arashiyama Bamboo Grove',
      placeName: 'Arashiyama',
      category: 'sightseeing',
      startTime: '12:00',
      endTime: '14:00',
      description: 'Walk through towering bamboo paths.',
    },
    {
      _id: 'item_5',
      dayNumber: 2,
      orderIndex: 2,
      title: 'Traditional Tea Ceremony',
      placeName: 'Tea House',
      category: 'culture',
      startTime: '15:00',
      endTime: '16:30',
      description: 'Participate in matcha preparation.',
    },
    {
      _id: 'item_6',
      dayNumber: 3,
      orderIndex: 0,
      title: 'Hotel Check-out',
      placeName: 'Hotel',
      category: 'lodging',
      startTime: '08:30',
      endTime: '09:30',
      description: 'Check out of the hotel before flight.',
    },
  ];

  test('buildChatItineraryContextPrompt provides exact destination, dates, duration, arrival/departure, and travel advisory', () => {
    const prompt = buildChatItineraryContextPrompt(
      {
        trip: mockTripData,
        itineraryItems: mockItineraryItems,
      },
      new Date(2026, 10, 16, 10, 0, 0)
    );

    assert.ok(prompt.includes('[EXACT CONTEXT: WHERE THE USER IS TRAVELLING]'));
    assert.ok(prompt.includes('Destination: Kyoto, Japan'));
    assert.ok(prompt.includes('Trip Title: Kyoto Cultural Odyssey'));
    assert.ok(prompt.includes('Travel Dates: 2026-11-15 to 2026-11-17 (2 nights'));
    assert.ok(prompt.includes('Day 1 Arrival Time: 14:30'));
    assert.ok(prompt.includes('Final Day Departure Time: 11:00'));
    assert.ok(prompt.includes('Travel Pacing: moderate'));
    assert.ok(prompt.includes('Temples, Tea Ceremonies, Local Cuisine'));
    assert.ok(prompt.includes('Level 1: Level 1: Exercise Normal Precautions'));
    assert.ok(prompt.includes('Official Advisory Reference URL: https://travel.state.gov/'));
  });

  test('buildChatItineraryContextPrompt provides exact standing during active trip (Day 2, Happening Now, Next Up, Completed)', () => {
    // Current time: Day 2 (Nov 16, 2026) at 10:00 AM
    // Item 3 is 09:00 - 11:00 (happening now)
    // Item 4 is 12:00 - 14:00 (next up)
    // Item 5 is 15:00 - 16:30 (next up)
    const activeNow = new Date(2026, 10, 16, 10, 0, 0);

    const prompt = buildChatItineraryContextPrompt(
      {
        trip: mockTripData,
        itineraryItems: mockItineraryItems,
      },
      activeNow
    );

    assert.ok(prompt.includes('[EXACT CONTEXT: WHERE THE USER STANDS IN THE PLANNED ITINERARY]'));
    assert.ok(prompt.includes('Overall Trip Standing: 🟢 ACTIVE TRIP'));
    assert.ok(prompt.includes('Current Active Itinerary Day: Day 2 of 3'));

    // Check today's breakdown
    assert.ok(prompt.includes("[TODAY'S SCHEDULE BREAKDOWN (DAY 2)]"));
    assert.ok(prompt.includes('📍 CURRENTLY HAPPENING NOW:'));
    assert.ok(prompt.includes('[09:00 - 11:00] Kinkaku-ji Temple Visit at Kinkaku-ji'));
    assert.ok(prompt.includes('⏳ NEXT UP TODAY:'));
    assert.ok(prompt.includes('Arashiyama Bamboo Grove'));
    assert.ok(prompt.includes('Traditional Tea Ceremony'));

    // Check full planned itinerary overview
    assert.ok(prompt.includes('[PLANNED FULL ITINERARY OVERVIEW]'));
    assert.ok(prompt.includes('Day 1'));
    assert.ok(prompt.includes('Day 2'));
    assert.ok(prompt.includes('Day 3'));
    assert.ok(prompt.includes('[TODAY / ACTIVE DAY]'));
    assert.ok(prompt.includes('[FINAL DAY]'));
  });

  test('buildChatItineraryContextPrompt provides exact standing for upcoming trip with countdown', () => {
    // Current time: 5 days before trip start (Nov 10, 2026)
    const upcomingNow = new Date(2026, 10, 10, 12, 0, 0);

    const prompt = buildChatItineraryContextPrompt(
      {
        trip: mockTripData,
        itineraryItems: mockItineraryItems,
      },
      upcomingNow
    );

    assert.ok(prompt.includes('Overall Trip Standing: ⏳ UPCOMING TRIP'));
    assert.ok(prompt.includes('Starts in 5 days'));
    assert.ok(prompt.includes('The user is in pre-trip planning mode'));
  });

  test('buildChatItineraryContextPrompt tracks skipped and healed items accurately', () => {
    const itemsWithSkipped = mockItineraryItems.map((item) => {
      if (item._id === 'item_4') {
        return {
          ...item,
          status: 'cannot_attend',
          notes: 'Bamboo grove closed due to high winds',
        };
      }
      if (item._id === 'item_5') {
        return {
          ...item,
          status: 'healed',
        };
      }
      return item;
    });

    const prompt = buildChatItineraryContextPrompt(
      {
        trip: mockTripData,
        itineraryItems: itemsWithSkipped,
        healingSummary: 'Replaced outdoor grove with indoor tea ceremony.',
      },
      new Date(2026, 10, 16, 13, 0, 0)
    );

    assert.ok(prompt.includes('⚠️ SKIPPED (COULD NOT ATTEND) TODAY:'));
    assert.ok(prompt.includes('Bamboo grove closed due to high winds'));
    assert.ok(prompt.includes('[✨ Healed Replacement]'));
    assert.ok(prompt.includes('Real-Time Healing Record: Replaced outdoor grove with indoor tea ceremony.'));
  });

  await testAsync('sendChatMessage sends request with systemInstruction containing exact trip and itinerary standing context', async () => {
    let capturedSystemInstruction = '';
    const prevFetch = global.fetch;

    try {
      await saveSecureApiKey('mock-key-for-chat');

      (global as any).fetch = async (url: string | URL | Request, init?: any) => {
        const urlStr = typeof url === 'string' ? url : (url as any).url || url.toString();
        if (urlStr.includes('generativelanguage.googleapis.com')) {
          const body = typeof init?.body === 'string' ? JSON.parse(init.body) : {};
          capturedSystemInstruction = body.systemInstruction?.parts?.[0]?.text || '';
          return new Response(
            JSON.stringify({
              candidates: [
                {
                  content: {
                    parts: [{ text: 'Here are the best matcha spots near Kinkaku-ji.' }],
                  },
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return prevFetch(url, init);
      };

      const reply = await sendChatMessage(
        'mock-key-for-chat',
        [{ role: 'user', content: 'What should I do right now?' }],
        {
          trip: mockTripData,
          itineraryItems: mockItineraryItems,
        },
        new Date(2026, 10, 16, 10, 0, 0)
      );

      assert.strictEqual(reply, 'Here are the best matcha spots near Kinkaku-ji.');
      assert.ok(
        capturedSystemInstruction.includes('[EXACT CONTEXT: WHERE THE USER IS TRAVELLING]'),
        'System instruction must contain where user is travelling'
      );
      assert.ok(
        capturedSystemInstruction.includes('[EXACT CONTEXT: WHERE THE USER STANDS IN THE PLANNED ITINERARY]'),
        'System instruction must contain where user stands in the itinerary'
      );
      assert.ok(
        capturedSystemInstruction.includes('Kyoto, Japan'),
        'System instruction must include destination'
      );
      assert.ok(
        capturedSystemInstruction.includes('Kinkaku-ji Temple Visit'),
        'System instruction must include current activity'
      );
      assert.ok(
        capturedSystemInstruction.includes('[PLANNED FULL ITINERARY OVERVIEW]'),
        'System instruction must include full multi-day itinerary'
      );
    } finally {
      (global as any).fetch = prevFetch;
      await deleteSecureApiKey();
    }
  });

  console.log(`\n--- 7. Testing Deep Itinerary Healing Engine (Edge Cases, Replacements & Multi-Day Safety) ---`);

  const healingMockTrip: any = {
    _id: 'trip_healing_test_999',
    destination: 'Tokyo, Japan',
    title: 'Tokyo Explorer',
    startDate: '2026-11-20',
    endDate: '2026-11-23',
    preferences: { pacing: 'moderate' },
  };

  const createTestItems = (): any[] => [
    {
      _id: 'day1_item_0',
      tripId: 'trip_healing_test_999',
      dayNumber: 1,
      orderIndex: 0,
      title: 'Day 1 Morning Activity',
      placeName: 'Morning Spot',
      category: 'sightseeing',
      startTime: '09:00',
      endTime: '11:00',
      durationMinutes: 120,
      status: 'scheduled',
      location: { type: 'Point', coordinates: [139.7, 35.6] },
    },
    {
      _id: 'day1_item_1',
      tripId: 'trip_healing_test_999',
      dayNumber: 1,
      orderIndex: 1,
      title: 'Day 1 Afternoon Activity',
      placeName: 'Afternoon Spot',
      category: 'culture',
      startTime: '12:00',
      endTime: '14:00',
      durationMinutes: 120,
      status: 'scheduled',
      location: { type: 'Point', coordinates: [139.71, 35.61] },
    },
    {
      _id: 'day1_item_2',
      tripId: 'trip_healing_test_999',
      dayNumber: 1,
      orderIndex: 2,
      title: 'Day 1 Evening Dinner',
      placeName: 'Evening Restaurant',
      category: 'food',
      startTime: '18:00',
      endTime: '20:00',
      durationMinutes: 120,
      status: 'scheduled',
      location: { type: 'Point', coordinates: [139.72, 35.62] },
    },
    {
      _id: 'day2_item_0',
      tripId: 'trip_healing_test_999',
      dayNumber: 2,
      orderIndex: 0,
      title: 'Day 2 Morning Shrine',
      placeName: 'Shrine Spot',
      category: 'culture',
      startTime: '09:30',
      endTime: '11:30',
      durationMinutes: 120,
      status: 'scheduled',
      location: { type: 'Point', coordinates: [139.73, 35.63] },
    },
  ];

  await testAsync('healItineraryWithGemini throws error if cannotAttendItemId is not found', async () => {
    let errorThrown: any = null;
    try {
      await healItineraryWithGemini(
        'mock-key',
        {
          tripId: healingMockTrip._id,
          currentLocation: { latitude: 35.6895, longitude: 139.6917 },
          currentTime: '10:00',
          cannotAttendItemId: 'non_existent_id_9999',
          reason: 'Test non existent item',
        },
        createTestItems(),
        healingMockTrip
      );
    } catch (err: any) {
      errorThrown = err;
    }

    assert.ok(errorThrown, 'Expected healItineraryWithGemini to throw for missing item');
    assert.ok(
      errorThrown.message.includes('Activity marked as cannot attend was not found in itinerary'),
      `Unexpected error message: ${errorThrown.message}`
    );
  });

  await testAsync('healItineraryWithGemini correctly replaces first item of day and sets coordinates from user GPS location', async () => {
    const items = createTestItems();
    const result = await healItineraryWithGemini(
      'mock-key',
      {
        tripId: healingMockTrip._id,
        currentLocation: { latitude: 35.6762, longitude: 139.6503 },
        currentTime: '09:15',
        cannotAttendItemId: 'day1_item_0',
        reason: 'Heavy rain in morning',
      },
      items,
      healingMockTrip
    );

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.skippedItem._id, 'day1_item_0');
    assert.strictEqual(result.skippedItem.status, 'cannot_attend');

    // Skipped item must be marked cannot_attend with notes containing time
    const skippedInList = result.itineraryItems.find((i) => i._id === 'day1_item_0');
    assert.ok(skippedInList);
    assert.strictEqual(skippedInList?.status, 'cannot_attend');
    assert.ok(skippedInList?.notes?.includes('09:15'));

    // Replacement item must be inserted with GPS coordinates matching user position
    const replacement = result.itineraryItems.find((i) => i._id.startsWith('replacement_'));
    assert.ok(replacement, 'Expected replacement item to be generated');
    assert.strictEqual(replacement?.dayNumber, 1);
    assert.strictEqual(replacement?.status, 'healed');
    assert.strictEqual(replacement?.category, 'relaxation');
    assert.strictEqual(replacement?.placeName, 'Local Artisan Rest Stop');
    assert.strictEqual(replacement?.location.type, 'Point');
    assert.strictEqual(replacement?.location.coordinates[0], 139.6503);
    assert.strictEqual(replacement?.location.coordinates[1], 35.6762);
    assert.ok(replacement?.healingMeta?.isHealed);
    assert.strictEqual(replacement?.healingMeta?.replacedItemId, 'day1_item_0');

    // Subsequent scheduled items on Day 1 must be marked healed
    const item1 = result.itineraryItems.find((i) => i._id === 'day1_item_1');
    const item2 = result.itineraryItems.find((i) => i._id === 'day1_item_2');
    assert.strictEqual(item1?.status, 'healed');
    assert.strictEqual(item1?.healingMeta?.isHealed, true);
    assert.strictEqual(item1?.healingMeta?.replacedItemId, 'day1_item_0');
    assert.strictEqual(item2?.status, 'healed');
    assert.strictEqual(item2?.healingMeta?.isHealed, true);
    assert.strictEqual(item2?.healingMeta?.replacedItemId, 'day1_item_0');

    // Day 2 item must remain untouched with scheduled status
    const day2Item = result.itineraryItems.find((i) => i._id === 'day2_item_0');
    assert.strictEqual(day2Item?.status, 'scheduled');
    assert.strictEqual(day2Item?.healingMeta, undefined);

    // Items must be sorted chronologically by dayNumber and orderIndex
    for (let idx = 0; idx < result.itineraryItems.length - 1; idx++) {
      const curr = result.itineraryItems[idx];
      const next = result.itineraryItems[idx + 1];
      assert.ok(
        curr.dayNumber < next.dayNumber || (curr.dayNumber === next.dayNumber && curr.orderIndex <= next.orderIndex),
        'Items must be strictly sorted by dayNumber and orderIndex'
      );
    }
  });

  await testAsync('healItineraryWithGemini handles skipping final item of a day without disrupting earlier items', async () => {
    const items = createTestItems();
    const result = await healItineraryWithGemini(
      'mock-key',
      {
        tripId: healingMockTrip._id,
        currentLocation: { latitude: 35.68, longitude: 139.75 },
        currentTime: '18:30',
        cannotAttendItemId: 'day1_item_2', // last item of Day 1
        reason: 'Restaurant fully booked',
      },
      items,
      healingMockTrip
    );

    assert.strictEqual(result.success, true);
    const day1Item0 = result.itineraryItems.find((i) => i._id === 'day1_item_0');
    const day1Item1 = result.itineraryItems.find((i) => i._id === 'day1_item_1');
    const day1Item2 = result.itineraryItems.find((i) => i._id === 'day1_item_2');

    // Earlier items must remain scheduled
    assert.strictEqual(day1Item0?.status, 'scheduled');
    assert.strictEqual(day1Item1?.status, 'scheduled');

    // Target item must be cannot_attend
    assert.strictEqual(day1Item2?.status, 'cannot_attend');

    // Replacement item must be added for evening
    const replacement = result.itineraryItems.find((i) => i._id.startsWith('replacement_'));
    assert.ok(replacement);
    assert.strictEqual(replacement?.dayNumber, 1);
    assert.strictEqual(replacement?.status, 'healed');
  });

  await testAsync('healItineraryWithGemini handles negative coordinates (Western and Southern hemispheres)', async () => {
    const items = createTestItems();
    const result = await healItineraryWithGemini(
      'mock-key',
      {
        tripId: healingMockTrip._id,
        currentLocation: { latitude: -22.9068, longitude: -43.1729 },
        currentTime: '14:00',
        cannotAttendItemId: 'day1_item_1',
      },
      items,
      healingMockTrip
    );

    const replacement = result.itineraryItems.find((i) => i._id.startsWith('replacement_'));
    assert.ok(replacement);
    assert.strictEqual(replacement?.location.coordinates[0], -43.1729);
    assert.strictEqual(replacement?.location.coordinates[1], -22.9068);
    assert.ok(replacement?.description.includes('-22.907'));
    assert.ok(replacement?.description.includes('-43.173'));
  });

  await testAsync('healItineraryWithGemini preserves previously skipped items when healing another item later in the day', async () => {
    const items = createTestItems();
    items[0].status = 'cannot_attend';
    items[0].notes = 'Previously skipped by user';

    const result = await healItineraryWithGemini(
      'mock-key',
      {
        tripId: healingMockTrip._id,
        currentLocation: { latitude: 35.68, longitude: 139.75 },
        currentTime: '13:00',
        cannotAttendItemId: 'day1_item_1',
      },
      items,
      healingMockTrip
    );

    const item0 = result.itineraryItems.find((i) => i._id === 'day1_item_0');
    assert.strictEqual(item0?.status, 'cannot_attend');
    assert.strictEqual(item0?.notes, 'Previously skipped by user');

    const item1 = result.itineraryItems.find((i) => i._id === 'day1_item_1');
    assert.strictEqual(item1?.status, 'cannot_attend');

    const item2 = result.itineraryItems.find((i) => i._id === 'day1_item_2');
    assert.strictEqual(item2?.status, 'healed');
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
