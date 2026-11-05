import mongoose from 'mongoose';

/**
 * GeoJSON Point Schema
 * Follows GeoJSON specification: coordinates are [longitude, latitude].
 * Useful for $near, $geoWithin, and $geoNear queries with a 2dsphere index.
 */
export const PointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
      required: true,
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
      validate: {
        validator: function (val) {
          return (
            Array.isArray(val) &&
            val.length === 2 &&
            typeof val[0] === 'number' &&
            typeof val[1] === 'number' &&
            val[0] >= -180 &&
            val[0] <= 180 &&
            val[1] >= -90 &&
            val[1] <= 90
          );
        },
        message: 'Coordinates must be valid [longitude (-180..180), latitude (-90..90)]',
      },
    },
  },
  { _id: false }
);

/**
 * GeoJSON Polygon Schema
 * Follows GeoJSON specification: coordinates are an array of linear rings,
 * where each linear ring is an array of four or more [longitude, latitude] pairs,
 * with the first and last coordinates being identical.
 * Useful for $geoIntersects queries (e.g. checking if a user/item is inside a risk zone).
 */
export const PolygonSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Polygon'],
      default: 'Polygon',
      required: true,
    },
    coordinates: {
      type: [[[Number]]], // array of rings: [[[lng, lat], [lng, lat], ...]]
      required: true,
    },
  },
  { _id: false }
);

