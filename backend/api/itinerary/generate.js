import { connectToDatabase } from '../../src/lib/db.js';
import { generateItineraryAI } from '../../src/lib/gemini.js';
import { getTripAdvisorAttractions } from '../../src/lib/tripadvisorAttractions.js';
import { getCountryTravelAdvisory } from '../../src/lib/countryAdvisories.js';
import { ItineraryItem } from '../../src/models/ItineraryItem.js';
import { Trip } from '../../src/models/Trip.js';

export default async function handler(req, res) {
  // Handle CORS preflight
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: `Method ${req.method} not allowed. Please use POST.`,
    });
  }

  try {
    const {
      destination,
      planned_trip_dates,
      startDate,
      endDate,
      arrivalTime,
      departureTime,
      preferences,
      userId,
      apiKey,
      documentId,
    } = req.body || {};

    if (!destination || typeof destination !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'destination is required and must be a string.',
      });
    }

    // Support both planned_trip_dates object and flat startDate/endDate
    const tripStart = planned_trip_dates?.startDate || startDate;
    const tripEnd = planned_trip_dates?.endDate || endDate;

    if (!tripStart || !tripEnd) {
      return res.status(400).json({
        success: false,
        error:
          'planned_trip_dates with startDate and endDate are required (e.g. { startDate: "2025-06-01", endDate: "2025-06-05" }).',
      });
    }

    // 1. Connect to MongoDB
    await connectToDatabase();

    // 1.5 Fetch TripAdvisor attractions using Gemini 3.5 Flash Lite if documentId is provided
    let tripAdvisorAttractions = [];
    if (documentId) {
      try {
        const attractionsData = await getTripAdvisorAttractions({
          documentId,
          destination: destination.trim(),
          apiKey,
        });
        tripAdvisorAttractions = attractionsData.attractions || [];
      } catch (attractionErr) {
        console.warn(`[Generate API] Could not fetch TripAdvisor attractions: ${attractionErr.message}`);
      }
    }

    // 1.7 Fetch Official Travel Advisory using Gemini 3.5 Flash-Lite if destination matches
    let travelAdvisory = null;
    try {
      const advisoryData = await getCountryTravelAdvisory({
        destination: destination.trim(),
        apiKey,
      });
      if (advisoryData && advisoryData.matched && advisoryData.advisory) {
        travelAdvisory = advisoryData.advisory;
      }
    } catch (advErr) {
      console.warn(`[Generate API] Could not fetch travel advisory: ${advErr.message}`);
    }

    // 2. Generate structured itinerary via Gemini AI
    const aiResult = await generateItineraryAI({
      destination: destination.trim(),
      startDate: tripStart,
      endDate: tripEnd,
      arrivalTime: arrivalTime || '14:00',
      departureTime: departureTime || '11:00',
      preferences: preferences || {},
      tripAdvisorAttractions,
      documentId,
      travelAdvisory,
      apiKey,
    });

    // 3. Fallback coordinate guarantee if model missed destination coordinates
    const destCoords =
      Array.isArray(aiResult.destinationLocation?.coordinates) &&
      aiResult.destinationLocation.coordinates.length === 2
        ? aiResult.destinationLocation.coordinates
        : [0, 0];

    // 4. Save Trip document to MongoDB
    const trip = await Trip.create({
      userId: userId || null,
      title: aiResult.tripTitle || `${destination.trim()} Trip`,
      destination: destination.trim(),
      documentId: documentId || null,
      destinationLocation: {
        type: 'Point',
        coordinates: destCoords,
      },
      startDate: new Date(tripStart),
      endDate: new Date(tripEnd),
      arrivalTime: arrivalTime || '14:00',
      departureTime: departureTime || '11:00',
      status: 'planning',
      preferences: preferences || {},
      travelAdvisory: travelAdvisory || undefined,
      aiSummary: aiResult.summary || '',
    });

    // 5. Transform and save ItineraryItems to MongoDB
    const rawItems = Array.isArray(aiResult.itineraryItems) ? aiResult.itineraryItems : [];

    const itemsToInsert = rawItems.map((item, index) => {
      // Validate GeoJSON coordinates
      const coords =
        Array.isArray(item.location?.coordinates) && item.location.coordinates.length === 2
          ? item.location.coordinates
          : destCoords;

      return {
        tripId: trip._id,
        dayNumber: Number(item.dayNumber) || 1,
        date: item.date ? new Date(item.date) : new Date(tripStart),
        orderIndex: Number(item.orderIndex) ?? index,
        title: item.title || `Activity ${index + 1}`,
        description: item.description || '',
        category: item.category || 'activity',
        startTime: item.startTime || '09:00',
        endTime: item.endTime || '10:30',
        durationMinutes: Number(item.durationMinutes) || 90,
        location: {
          type: 'Point',
          coordinates: [Number(coords[0]), Number(coords[1])],
        },
        placeName: item.placeName || item.title || destination,
        address: item.address || '',
        estimatedCost: item.estimatedCost || { amount: 0, currency: 'USD' },
        notes: item.notes || '',
        status: 'scheduled',
      };
    });

    const savedItems = await ItineraryItem.insertMany(itemsToInsert);

    // 6. Return response
    return res.status(201).json({
      success: true,
      message: 'Itinerary generated and saved successfully.',
      trip,
      itineraryItems: savedItems,
    });
  } catch (error) {
    console.error('Error generating itinerary:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Internal server error while generating itinerary.',
    });
  }
}

