import { connectToDatabase } from '../../src/lib/db.js';
import { healItineraryAI } from '../../src/lib/gemini.js';
import { ItineraryItem } from '../../src/models/ItineraryItem.js';
import { Trip } from '../../src/models/Trip.js';

export default async function handler(req, res) {
  // CORS configuration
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
    const { tripId, currentLocation, currentTime, cannotAttendItemId, reason, apiKey } =
      req.body || {};

    if (!tripId) {
      return res.status(400).json({ success: false, error: 'tripId is required.' });
    }

    if (!cannotAttendItemId) {
      return res.status(400).json({
        success: false,
        error: 'cannotAttendItemId is required to know which activity was skipped.',
      });
    }

    // Normalize coordinates: accept { latitude, longitude }, { coords: { latitude, longitude } }, or [lng, lat]
    let normalizedLocation = { longitude: 0, latitude: 0 };
    if (Array.isArray(currentLocation) && currentLocation.length === 2) {
      normalizedLocation = { longitude: Number(currentLocation[0]), latitude: Number(currentLocation[1]) };
    } else if (currentLocation?.coords) {
      normalizedLocation = {
        longitude: Number(currentLocation.coords.longitude),
        latitude: Number(currentLocation.coords.latitude),
      };
    } else if (currentLocation?.latitude !== undefined && currentLocation?.longitude !== undefined) {
      normalizedLocation = {
        longitude: Number(currentLocation.longitude),
        latitude: Number(currentLocation.latitude),
      };
    }

    // 1. Connect to MongoDB
    await connectToDatabase();

    // 2. Fetch the Trip and the target ItineraryItem
    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ success: false, error: `Trip not found with id ${tripId}` });
    }

    const skippedItem = await ItineraryItem.findOne({
      _id: cannotAttendItemId,
      tripId: trip._id,
    });

    if (!skippedItem) {
      return res.status(404).json({
        success: false,
        error: `ItineraryItem not found with id ${cannotAttendItemId} for this trip.`,
      });
    }

    // 3. Mark the item as cannot_attend / skipped
    skippedItem.status = 'cannot_attend';
    skippedItem.notes = reason
      ? `Cannot attend: ${reason}. Original: ${skippedItem.notes || ''}`
      : skippedItem.notes || 'Marked as Cannot Attend by user.';
    await skippedItem.save();

    // 4. Fetch the subsequent remaining items for the same day
    const remainingItems = await ItineraryItem.find({
      tripId: trip._id,
      dayNumber: skippedItem.dayNumber,
      orderIndex: { $gt: skippedItem.orderIndex },
      status: { $in: ['scheduled', 'healed'] },
    }).sort({ orderIndex: 1 });

    const timeStr = currentTime || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // 5. Ask Gemini AI to heal the itinerary
    const aiHealingResult = await healItineraryAI({
      tripTitle: trip.title,
      destination: trip.destination,
      currentLocation: normalizedLocation,
      currentTime: timeStr,
      cannotAttendItem: skippedItem,
      remainingItems,
      apiKey,
    });

    const recalculatedList = Array.isArray(aiHealingResult.recalculatedItems)
      ? aiHealingResult.recalculatedItems
      : [];

    // 6. Update database with healed items
    for (const rec of recalculatedList) {
      if (rec.originalItemId && rec.isReplacement !== true) {
        // Update existing item
        await ItineraryItem.findByIdAndUpdate(rec.originalItemId, {
          startTime: rec.startTime,
          endTime: rec.endTime,
          orderIndex: rec.orderIndex,
          title: rec.title,
          description: rec.description,
          notes: rec.notes || `Healed schedule after skipping ${skippedItem.title}`,
          status: 'healed',
          'healingMeta.isHealed': true,
          'healingMeta.replacedItemId': skippedItem._id,
          'healingMeta.healingReason': aiHealingResult.healingSummary || 'Real-time schedule recalculation',
          'healingMeta.healedAt': new Date(),
        });
      } else {
        // Insert new replacement activity
        const coords =
          Array.isArray(rec.location?.coordinates) && rec.location.coordinates.length === 2
            ? rec.location.coordinates
            : [normalizedLocation.longitude, normalizedLocation.latitude];

        await ItineraryItem.create({
          tripId: trip._id,
          dayNumber: skippedItem.dayNumber,
          date: skippedItem.date,
          orderIndex: rec.orderIndex,
          title: rec.title,
          description: rec.description || '',
          category: rec.category || 'activity',
          startTime: rec.startTime,
          endTime: rec.endTime,
          durationMinutes: rec.durationMinutes || 60,
          location: {
            type: 'Point',
            coordinates: [Number(coords[0]), Number(coords[1])],
          },
          placeName: rec.placeName || rec.title,
          address: rec.address || '',
          notes: rec.notes || `Replacement suggested after skipping ${skippedItem.title}`,
          status: 'healed',
          healingMeta: {
            isHealed: true,
            replacedItemId: skippedItem._id,
            healingReason: aiHealingResult.healingSummary || 'Real-time replacement activity',
            healedAt: new Date(),
          },
        });
      }
    }

    // 7. Retrieve all updated items for the trip
    const updatedItinerary = await ItineraryItem.find({ tripId: trip._id }).sort({
      dayNumber: 1,
      orderIndex: 1,
    });

    return res.status(200).json({
      success: true,
      message: 'Itinerary healed successfully.',
      trip,
      healingSummary: aiHealingResult.healingSummary || 'Schedule recalculated based on your current location and time.',
      skippedItem,
      itineraryItems: updatedItinerary,
    });
  } catch (error) {
    console.error('Error healing itinerary:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Internal server error while healing itinerary.',
    });
  }
}

