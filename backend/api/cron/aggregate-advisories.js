/**
 * Vercel Serverless Function / Cron Job: Automated Advisory Aggregation
 *
 * Route: GET /api/cron/aggregate-advisories (triggered by Vercel Cron or manual webhook)
 * Route: POST /api/cron/aggregate-advisories (allows manual execution with options)
 *
 * Workflow:
 * 1. Fetches official government travel safety advisories for key destinations
 * 2. Parses unstructured advisory text using Gemini 2.5 Flash to extract scam hotspots
 * 3. Enforces strict GeoJSON Point coordinates and schema constraints
 * 4. Upserts extracted data into the ScamHotspots MongoDB collection
 *
 * @module api/cron/aggregate-advisories
 */

import { fetchAdvisoryContent } from '../../src/lib/advisoryFetcher.js';
import { ADVISORY_SOURCES, getSourcesForCountry } from '../../src/lib/advisorySources.js';
import { connectToDatabase } from '../../src/lib/db.js';
import { parseAdvisoryForScams } from '../../src/lib/gemini.js';
import { ingestScamHotspots } from '../../src/lib/scamIngestion.js';

export default async function handler(req, res) {
  // Set CORS headers for browser/dashboard access
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: `Method ${req.method} not allowed. Use GET or POST.`,
    });
  }

  // Optional Vercel Cron Secret verification:
  // When CRON_SECRET is configured in Vercel, requests from Vercel's Cron scheduler
  // contain the header "Authorization: Bearer <CRON_SECRET>".
  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (expectedSecret) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    const queryKey = req.query?.key;

    if (token !== expectedSecret && queryKey !== expectedSecret) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized. Invalid or missing CRON_SECRET.',
      });
    }
  }

  const startTime = Date.now();

  try {
    // Determine optional filters from query or request body
    const countryFilter = req.query?.country || req.body?.country;
    const explicitApiKey = req.query?.apiKey || req.body?.apiKey;

    const sourcesToProcess = countryFilter
      ? getSourcesForCountry(countryFilter)
      : ADVISORY_SOURCES;

    if (!sourcesToProcess || sourcesToProcess.length === 0) {
      return res.status(400).json({
        success: false,
        error: countryFilter
          ? `No advisory sources configured for country: "${countryFilter}"`
          : 'No advisory sources configured.',
      });
    }

    console.log(
      `[Scout Cron] Starting advisory aggregation for ${sourcesToProcess.length} source(s)...`
    );

    // Ensure database connection is established early
    await connectToDatabase();

    const results = [];
    let totalHotspotsFound = 0;
    let totalUpserted = 0;
    let totalModified = 0;
    let totalSkipped = 0;

    // Process sources sequentially or in controlled batches to stay within API rate limits
    for (const source of sourcesToProcess) {
      const sourceLog = {
        sourceId: source.id,
        country: source.country,
        url: source.url,
        status: 'pending',
        fetch: null,
        aiExtraction: null,
        dbIngestion: null,
      };

      try {
        // Step 1: Web Fetch raw advisory HTML and clean to text
        console.log(`[Scout Cron] Fetching advisory: ${source.country} (${source.url})`);
        const fetchResult = await fetchAdvisoryContent(source);

        if (!fetchResult.success) {
          sourceLog.status = 'fetch_failed';
          sourceLog.fetch = {
            success: false,
            error: fetchResult.error,
          };
          results.push(sourceLog);
          console.warn(`[Scout Cron] Fetch failed for ${source.country}: ${fetchResult.error}`);
          continue;
        }

        sourceLog.fetch = {
          success: true,
          contentLength: fetchResult.content?.length || 0,
          fetchedAt: fetchResult.fetchedAt,
        };

        // Step 2: AI Parsing via Gemini with structured JSON output
        console.log(`[Scout Cron] Parsing advisory text with Gemini for ${source.country}...`);
        let aiParsed;
        try {
          aiParsed = await parseAdvisoryForScams({
            rawContent: fetchResult.content,
            sourceUrl: source.url,
            country: source.country,
            city: source.city,
            apiKey: explicitApiKey,
          });
        } catch (aiErr) {
          sourceLog.status = 'ai_parse_failed';
          sourceLog.aiExtraction = {
            success: false,
            error: aiErr.message,
          };
          results.push(sourceLog);
          console.error(`[Scout Cron] AI parsing failed for ${source.country}:`, aiErr.message);
          continue;
        }

        const hotspots = aiParsed?.scamHotspots || [];
        totalHotspotsFound += hotspots.length;

        sourceLog.aiExtraction = {
          success: true,
          hotspotsFound: hotspots.length,
          sourceReliability: aiParsed?.sourceReliability || 'unknown',
          extractionNotes: aiParsed?.extractionNotes || '',
        };

        // Step 3: MongoDB Ingestion & Upsert
        console.log(
          `[Scout Cron] Ingesting ${hotspots.length} scam hotspot(s) for ${source.country}...`
        );
        const ingestionResult = await ingestScamHotspots(aiParsed, source.url);

        totalUpserted += ingestionResult.upserted;
        totalModified += ingestionResult.modified;
        totalSkipped += ingestionResult.invalidEntries;

        sourceLog.dbIngestion = ingestionResult;
        sourceLog.status = 'completed';
        results.push(sourceLog);
      } catch (itemErr) {
        sourceLog.status = 'error';
        sourceLog.error = itemErr.message;
        results.push(sourceLog);
        console.error(`[Scout Cron] Unexpected error processing ${source.country}:`, itemErr);
      }
    }

    const durationMs = Date.now() - startTime;
    const completedCount = results.filter((r) => r.status === 'completed').length;

    console.log(
      `[Scout Cron] Finished in ${durationMs}ms. ${completedCount}/${sourcesToProcess.length} sources completed. ${totalUpserted} upserted, ${totalModified} modified.`
    );

    return res.status(200).json({
      success: true,
      message: 'Automated advisory aggregation completed',
      timestamp: new Date().toISOString(),
      durationMs,
      summary: {
        totalSources: sourcesToProcess.length,
        completedSources: completedCount,
        failedSources: sourcesToProcess.length - completedCount,
        totalHotspotsFound,
        totalUpserted,
        totalModified,
        totalSkipped,
      },
      sources: results,
    });
  } catch (fatalErr) {
    console.error('[Scout Cron] Fatal aggregation pipeline error:', fatalErr);
    return res.status(500).json({
      success: false,
      error: `Fatal advisory aggregation error: ${fatalErr.message}`,
    });
  }
}

