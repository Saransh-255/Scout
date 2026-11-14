import mongoose from 'mongoose';
import { PointSchema, PolygonSchema } from './schemas/geojson.js';

const TripSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false, // can be anonymous or linked to a registered user
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Trip title is required'],
      trim: true,
      maxlength: 150,
    },
    destination: {
      type: String,
      required: [true, 'Destination is required'],
      trim: true,
    },
    // Optional TripAdvisor document_id (e.g. "geo:298184")
    documentId: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    // GeoJSON Point for the epicenter/center of the destination
    destinationLocation: {
      type: PointSchema,
      required: true,
    },
    // Optional GeoJSON Polygon representing destination boundaries/administrative region
    regionBoundary: {
      type: PolygonSchema,
      required: false,
    },
    startDate: {
      type: Date,
      required: [true, 'Trip start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'Trip end date is required'],
    },
    arrivalTime: {
      type: String, // e.g. "14:00"
      trim: true,
      default: null,
    },
    departureTime: {
      type: String, // e.g. "11:00"
      trim: true,
      default: null,
    },
    status: {
      type: String,
      enum: ['planning', 'active', 'completed', 'cancelled'],
      default: 'planning',
      index: true,
    },
    budget: {
      total: { type: Number, default: 0 },
      currency: { type: String, default: 'USD', uppercase: true, trim: true },
      spent: { type: Number, default: 0 },
    },
    preferences: {
      travelStyle: { type: String, default: 'balanced' },
      pacing: { type: String, default: 'moderate' },
      interests: [{ type: String, trim: true }],
      customNotes: { type: String, trim: true },
    },
    travelAdvisory: {
      country: { type: String, trim: true },
      rank: { type: Number },
      advisoryUrl: { type: String, trim: true },
      advisoryLevel: { type: Number, min: 1, max: 4 },
      levelDescription: { type: String, trim: true },
      badgeColor: { type: String, trim: true },
      summary: { type: String, trim: true },
      alertAreas: [{ type: String, trim: true }],
      keyPrecautions: [{ type: String, trim: true }],
      source: { type: String, trim: true },
      challengeDetected: { type: Boolean, default: false },
    },
    aiSummary: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound & Geospatial Indexes
TripSchema.index({ userId: 1, startDate: -1 });
TripSchema.index({ destinationLocation: '2dsphere' });
TripSchema.index({ regionBoundary: '2dsphere' });

export const Trip = mongoose.models.Trip || mongoose.model('Trip', TripSchema);
export default Trip;

