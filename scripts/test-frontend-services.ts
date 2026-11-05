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
import { apiGenerateItinerary, apiHealItinerary } from '@/services/itineraryApi';
import { calculateNights, formatDisplayDate, toISODateString } from '@/utils/date';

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

  let generatedTrip: any = null;
  let generatedItems: any = null;

  await testAsync('apiGenerateItinerary returns structured trip and itinerary items', async () => {
    const res = await apiGenerateItinerary(
      {
        destination: 'Tokyo, Japan',
        planned_trip_dates: { startDate: '2025-05-10', endDate: '2025-05-13' },
      },
      'http://127.0.0.1:9999' // Point to unreachable port to test resilient client fallback
    );

    assert.strictEqual(res.success, true);
    assert.ok(res.trip, 'Expected trip object');
    assert.strictEqual(res.trip.destination, 'Tokyo, Japan');
    assert.strictEqual(res.trip.destinationLocation.type, 'Point');
    assert.ok(Array.isArray(res.trip.destinationLocation.coordinates));
    assert.ok(res.itineraryItems.length > 0, 'Expected itinerary items');

    // Verify all items have GeoJSON points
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
      'http://127.0.0.1:9999'
    );

    assert.strictEqual(healRes.success, true);
    assert.ok(healRes.healingSummary);
    assert.strictEqual(healRes.skippedItem._id, targetItem._id);

    // The skipped item must now have status 'cannot_attend'
    const foundSkipped = healRes.itineraryItems.find((i: any) => i._id === targetItem._id);
    assert.strictEqual(foundSkipped?.status, 'cannot_attend');

    // There must be a replacement item or healed items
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
      'http://127.0.0.1:9999'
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
      'http://127.0.0.1:9999'
    );
    const day1Relaxed = relaxedRes.itineraryItems.filter((i) => i.dayNumber === 1);
    assert.strictEqual(day1Relaxed.length, 2, 'Relaxed pacing should have 2 items per day');

    const intenseRes = await apiGenerateItinerary(
      {
        destination: 'Rome, Italy',
        planned_trip_dates: { startDate: '2025-07-01', endDate: '2025-07-03' }, // 2 days
        preferences: { pacing: 'intense' },
      },
      'http://127.0.0.1:9999'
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
      'http://127.0.0.1:9999'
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
      'http://127.0.0.1:9999'
    );

    const allText = res.itineraryItems
      .map((i) => `${i.title} ${i.placeName} ${i.description}`)
      .join(' ')
      .toLowerCase();

    assert.ok(allText.includes('senso-ji') || allText.includes('sensoji'), 'Expected Senso-ji Temple');
    assert.ok(allText.includes('shibuya'), 'Expected Shibuya Crossing');
    assert.ok(allText.includes('meiji'), 'Expected Meiji Jingu Shrine');
    assert.ok(allText.includes('skytree') || allText.includes('tower'), 'Expected Skytree or Tokyo Tower');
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
      'http://127.0.0.1:9999'
    );

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.trip.documentId, 'geo:298564');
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
