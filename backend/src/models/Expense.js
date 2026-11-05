import mongoose from 'mongoose';
import { PointSchema } from './schemas/geojson.js';

const ExpenseSchema = new mongoose.Schema(
  {
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      required: [true, 'Trip reference is required'],
      index: true,
    },
    itineraryItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ItineraryItem',
      required: false,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    amount: {
      type: Number,
      required: [true, 'Expense amount is required'],
      min: [0, 'Amount cannot be negative'],
    },
    currency: {
      type: String,
      default: 'USD',
      uppercase: true,
      trim: true,
      maxlength: 3,
    },
    convertedAmount: {
      type: Number,
      required: false,
    },
    category: {
      type: String,
      enum: [
        'transport',
        'food',
        'accommodation',
        'entertainment',
        'shopping',
        'emergency',
        'other',
      ],
      default: 'other',
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Expense description is required'],
      trim: true,
    },
    date: {
      type: Date,
      default: Date.now,
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'credit_card', 'debit_card', 'mobile_pay', 'other'],
      default: 'credit_card',
    },
    // GeoJSON Point of where the transaction took place
    location: {
      type: PointSchema,
      required: false,
    },
    receiptUrl: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
ExpenseSchema.index({ tripId: 1, date: -1 });
ExpenseSchema.index({ location: '2dsphere' });

export const Expense = mongoose.models.Expense || mongoose.model('Expense', ExpenseSchema);
export default Expense;

