/**
 * Scam Hotspot Ingestion Module
 *
 * Validates and upserts parsed advisory data (from Gemini) into the
 * ScamHotspot MongoDB collection using efficient bulkWrite operations.
 *
 * @module lib/scamIngestion
 */

import ScamHotspot from '../models/ScamHotspot.js';
import { connectToDatabase } from './db.js';

// ─── Constants ───────────────────────────────────────────────────────────────

/** Allowed scamType values (mirrors the Mongoose enum). */
const VALID_SCAM_TYPES = new Set([
  'pickpocket',
  'fake_taxi',
  'overcharging',
  'distraction',
  'ticket_fraud',
  'atm_skimming',
  'fake_police',
  'friendship_bracelet',
  'spilled_drink',
  'other',
]);

/** Allowed severity levels (mirrors the Mongoose enum). */
const VALID_SEVERITIES = new Set(['low', 'medium', 'high', 'critical']);

/** Default radius in metres when the AI omits or returns a bad value. */
const DEFAULT_RADIUS_METERS = 200;

// ─── Validation ──────────────────────────────────────────────────────────────

/**
 * Validate and sanitise a single scam-hotspot entry extracted by Gemini.
 *
 * @param {Object} entry - Raw scam entry from the AI response.
 * @returns {{ valid: boolean, sanitized?: Object, reason?: string }}
 */
export function validateScamEntry(entry) {
  if (!entry || typeof entry !== 'object') {
    return { valid: false, reason: 'Entry is not a valid object' };
  }

  // --- Required string fields ---
  const requiredStringFields = [
    'name',
    'description',
    'scamType',
    'city',
    'country',
    'safetyAdvice',
  ];

  for (const field of requiredStringFields) {
    if (!entry[field] || typeof entry[field] !== 'string' || !entry[field].trim()) {
      return { valid: false, reason: `Missing or empty required field: ${field}` };
    }
  }

  // --- scamType enum check ---
  const scamType = entry.scamType.trim().toLowerCase();
  if (!VALID_SCAM_TYPES.has(scamType)) {
    return {
      valid: false,
      reason: `Invalid scamType "${entry.scamType}". Must be one of: ${[...VALID_SCAM_TYPES].join(', ')}`,
    };
  }

  // --- severity enum check (default to 'medium' if missing) ---
  let severity = (entry.severity || 'medium').trim().toLowerCase();
  if (!VALID_SEVERITIES.has(severity)) {
    severity = 'medium';
  }

  // --- location validation ---
  if (!entry.location || typeof entry.location !== 'object') {
    return { valid: false, reason: 'Missing required field: location' };
  }

  if (entry.location.type !== 'Point') {
    return { valid: false, reason: `location.type must be "Point", got "${entry.location.type}"` };
  }

  const coords = entry.location.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2) {
    return { valid: false, reason: 'location.coordinates must be an array of exactly 2 numbers [lng, lat]' };
  }

  const lng = Number(coords[0]);
  const lat = Number(coords[1]);

  if (Number.isNaN(lng) || Number.isNaN(lat)) {
    return { valid: false, reason: `Coordinates contain non-numeric values: [${coords}]` };
  }

  if (lng < -180 || lng > 180) {
    return { valid: false, reason: `Longitude ${lng} out of valid range [-180, 180]` };
  }

  if (lat < -90 || lat > 90) {
    return { valid: false, reason: `Latitude ${lat} out of valid range [-90, 90]` };
  }

  // --- Build sanitised output ---
  const radiusRaw = Number(entry.radiusMeters);
  const radiusMeters =
    !Number.isNaN(radiusRaw) && radiusRaw > 0 ? radiusRaw : DEFAULT_RADIUS_METERS;

  const sanitized = {
    name: entry.name.trim().slice(0, 150),
    description: entry.description.trim(),
    scamType,
    severity,
    city: entry.city.trim(),
    country: entry.country.trim(),
    location: {
      type: 'Point',
      coordinates: [lng, lat],
    },
    radiusMeters,
    safetyAdvice: entry.safetyAdvice.trim(),
    ...(entry.activeHours && typeof entry.activeHours === 'string'
      ? { activeHours: entry.activeHours.trim() }
      : {}),
  };

  return { valid: true, sanitized };
}

// ─── Ingestion ───────────────────────────────────────────────────────────────

/**
 * Ingest an array of AI-parsed scam hotspots into MongoDB via upsert.
 *
 * For each valid entry we build an `updateOne` upsert keyed on
 * (name, city, country, scamType) so duplicate advisories for the same
 * location/type are merged rather than duplicated.
 *
 * @param {Object}  parsedData         - Gemini's parsed output containing `scamHotspots`.
 * @param {string}  sourceUrl          - URL of the advisory source for attribution.
 * @returns {Promise<Object>} Summary of the ingestion operation.
 */
export async function ingestScamHotspots(parsedData, sourceUrl) {
  await connectToDatabase();

  const hotspots = parsedData?.scamHotspots;

  if (!Array.isArray(hotspots) || hotspots.length === 0) {
    console.log('[Scam Ingestion] No scam hotspots to ingest.');
    return {
      totalReceived: 0,
      validEntries: 0,
      invalidEntries: 0,
      upserted: 0,
      modified: 0,
      errors: [],
    };
  }

  const totalReceived = hotspots.length;
  const bulkOps = [];
  const errors = [];
  let invalidEntries = 0;

  for (let i = 0; i < hotspots.length; i++) {
    const raw = hotspots[i];
    const result = validateScamEntry(raw);

    if (!result.valid) {
      invalidEntries++;
      const warning = `[Scam Ingestion] Skipping entry ${i} ("${raw?.name || 'unknown'}"): ${result.reason}`;
      console.warn(warning);
      errors.push(warning);
      continue;
    }

    const { sanitized } = result;

    bulkOps.push({
      updateOne: {
        filter: {
          name: sanitized.name,
          city: sanitized.city,
          country: sanitized.country,
          scamType: sanitized.scamType,
        },
        update: {
          $set: {
            description: sanitized.description,
            severity: sanitized.severity,
            location: sanitized.location,
            radiusMeters: sanitized.radiusMeters,
            safetyAdvice: sanitized.safetyAdvice,
            ...(sanitized.activeHours ? { activeHours: sanitized.activeHours } : {}),
            advisorySource: sourceUrl,
            lastVerifiedAt: new Date(),
          },
          $inc: { reportedCount: 1 },
          $setOnInsert: { isVerified: false },
        },
        upsert: true,
      },
    });
  }

  const validEntries = bulkOps.length;

  // Nothing valid to write
  if (validEntries === 0) {
    console.log(
      `[Scam Ingestion] Processed ${totalReceived} entries: 0 upserted, 0 modified, ${invalidEntries} skipped`
    );
    return { totalReceived, validEntries: 0, invalidEntries, upserted: 0, modified: 0, errors };
  }

  // Execute the bulk write
  try {
    const bulkResult = await ScamHotspot.bulkWrite(bulkOps, { ordered: false });

    const upserted = bulkResult.upsertedCount ?? 0;
    const modified = bulkResult.modifiedCount ?? 0;

    console.log(
      `[Scam Ingestion] Processed ${totalReceived} entries: ${upserted} upserted, ${modified} modified, ${invalidEntries} skipped`
    );

    return { totalReceived, validEntries, invalidEntries, upserted, modified, errors };
  } catch (err) {
    const errorMessage = `[Scam Ingestion] bulkWrite failed: ${err.message}`;
    console.error(errorMessage);
    errors.push(errorMessage);

    // If it's a BulkWriteError, partial results may still be available
    const upserted = err.result?.nUpserted ?? 0;
    const modified = err.result?.nModified ?? 0;

    return { totalReceived, validEntries, invalidEntries, upserted, modified, errors };
  }
}
