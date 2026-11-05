import mongoose from 'mongoose';
import { PointSchema } from './schemas/geojson.js';

const ItineraryItemSchema = new mongoose.Schema(
  {
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      required: [true, 'Trip ID reference is required'],
      index: true,
    },
    dayNumber: {
      type: Number,
      required: [true, 'Day number is required (1-indexed)'],
      min: 1,
    },
    date: {
      type: Date,
      required: false,
    },
    orderIndex: {
      type: Number,
      required: [true, 'Order index is required for chronological sequence'],
      default: 0,
    },
    title: {
      type: String,
      required: [true, 'Activity title is required'],
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      trim: true,
    },
    category: {
      type: String,
      enum: [
        'sightseeing',
        'activity',
        'food',
        'transit',
        'lodging',
        'relaxation',
        'nightlife',
        'culture',
      ],
      default: 'activity',
    },
    startTime: {
      type: String, // e.g. "09:30" or ISO string
      required: [true, 'Start time is required'],
    },
    endTime: {
      type: String, // e.g. "11:30" or ISO string
      required: [true, 'End time is required'],
    },
    durationMinutes: {
      type: Number,
      default: 60,
    },
    // GeoJSON Point for the physical place (crucial for spatial proximity & healing routing)
    location: {
      type: PointSchema,
      required: [true, 'GeoJSON location is required for spatial query and route optimization'],
    },
    placeName: {
      type: String,
      required: [true, 'Place or POI name is required'],
      trim: true,
    },
    address: {
      type: String,
      trim: true,
    },
    geoapifyPlaceId: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ['scheduled', 'in_progress', 'completed', 'cannot_attend', 'skipped', 'healed'],
      default: 'scheduled',
      index: true,
    },
    estimatedCost: {
      amount: { type: Number, default: 0 },
      currency: { type: String, default: 'USD', uppercase: true },
    },
    notes: {
      type: String,
      trim: true,
    },
    // Metadata populated if this item was touched by the Itinerary Healing engine
    healingMeta: {
      isHealed: { type: Boolean, default: false },
      replacedItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'ItineraryItem' },
      healingReason: { type: String },
      healedAt: { type: Date },
      originalSchedule: {
        startTime: String,
        endTime: String,
        orderIndex: Number,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Compound and Geospatial Indexes
ItineraryItemSchema.index({ tripId: 1, dayNumber: 1, orderIndex: 1 });
ItineraryItemSchema.index({ location: '2dsphere' });
ItineraryItemSchema.index({ tripId: 1, status: 1 });

export const ItineraryItem =
  mongoose.models.ItineraryItem || mongoose.model('ItineraryItem', ItineraryItemSchema);
export default ItineraryItem;

