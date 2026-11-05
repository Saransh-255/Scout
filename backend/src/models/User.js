import mongoose from 'mongoose';
import { PointSchema } from './schemas/geojson.js';

const UserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    authProvider: {
      type: String,
      enum: ['email', 'google', 'apple'],
      default: 'email',
    },
    homeCurrency: {
      type: String,
      default: 'USD',
      uppercase: true,
      trim: true,
      maxlength: 3,
    },
    // GeoJSON Point representing the user's permanent home base
    homeLocation: {
      type: PointSchema,
      required: false,
    },
    // GeoJSON Point representing the user's most recent live coordinates
    lastKnownLocation: {
      type: PointSchema,
      required: false,
    },
    preferences: {
      travelStyle: {
        type: String,
        enum: ['budget', 'balanced', 'luxury', 'backpacker', 'family', 'adventure'],
        default: 'balanced',
      },
      preferredPace: {
        type: String,
        enum: ['relaxed', 'moderate', 'intense'],
        default: 'moderate',
      },
      interests: [{ type: String, trim: true }],
      dietaryRestrictions: [{ type: String, trim: true }],
    },
    emergencyContact: {
      name: { type: String, trim: true },
      phone: { type: String, trim: true },
      relationship: { type: String, trim: true },
    },
  },
  {
    timestamps: true,
  }
);

// 2dsphere indexes for geospatial search
UserSchema.index({ lastKnownLocation: '2dsphere' });
UserSchema.index({ homeLocation: '2dsphere' });

export const User = mongoose.models.User || mongoose.model('User', UserSchema);
export default User;

