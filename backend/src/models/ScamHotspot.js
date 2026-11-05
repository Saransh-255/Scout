import mongoose from 'mongoose';
import { PointSchema, PolygonSchema } from './schemas/geojson.js';

const ScamHotspotSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Hotspot name is required'],
      trim: true,
      maxlength: 150,
    },
    description: {
      type: String,
      required: [true, 'Detailed scam description is required'],
      trim: true,
    },
    scamType: {
      type: String,
      enum: [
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
      ],
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
      index: true,
    },
    city: {
      type: String,
      required: [true, 'City name is required'],
      trim: true,
      index: true,
    },
    country: {
      type: String,
      required: [true, 'Country name is required'],
      trim: true,
    },
    // GeoJSON Point: Primary pinpoint of the scam hotspot (for $near queries)
    location: {
      type: PointSchema,
      required: [true, 'GeoJSON location point is required for proximity warnings'],
    },
    // GeoJSON Polygon: Area boundary/polygon ring covering market or district (for $geoIntersects queries)
    riskZone: {
      type: PolygonSchema,
      required: false,
    },
    radiusMeters: {
      type: Number,
      default: 200,
    },
    reportedCount: {
      type: Number,
      default: 1,
    },
    isVerified: {
      type: Boolean,
      default: false,
      index: true,
    },
    safetyAdvice: {
      type: String,
      required: [true, 'Actionable safety advice is required'],
      trim: true,
    },
    activeHours: {
      type: String,
      trim: true, // e.g. "21:00-04:00" or "All day"
    },
    advisorySource: {
      type: String,
      trim: true,
    },
    lastVerifiedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// 2dsphere indexes enabling geospatial queries:
// - $near: "Find all scam hotspots within 500m of user's current GPS location"
// - $geoIntersects: "Check if user's path intersects any dangerous polygon perimeter"
ScamHotspotSchema.index({ location: '2dsphere' });
ScamHotspotSchema.index({ riskZone: '2dsphere' });
ScamHotspotSchema.index({ city: 1, severity: 1 });
ScamHotspotSchema.index({ name: 1, city: 1, country: 1, scamType: 1 });

export const ScamHotspot =
  mongoose.models.ScamHotspot || mongoose.model('ScamHotspot', ScamHotspotSchema);
export default ScamHotspot;

