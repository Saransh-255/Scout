export type GeoPoint = {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
};

export type ItineraryCategory =
  | 'sightseeing'
  | 'activity'
  | 'food'
  | 'transit'
  | 'lodging'
  | 'relaxation'
  | 'nightlife'
  | 'culture';

export type ItineraryItemStatus =
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'cannot_attend'
  | 'skipped'
  | 'healed';

export type ItineraryItem = {
  _id: string;
  tripId: string;
  dayNumber: number;
  date?: string;
  orderIndex: number;
  title: string;
  description?: string;
  category: ItineraryCategory;
  startTime: string; // e.g. "09:00"
  endTime: string;   // e.g. "11:00"
  durationMinutes: number;
  location: GeoPoint;
  placeName: string;
  address?: string;
  geoapifyPlaceId?: string;
  status: ItineraryItemStatus;
  estimatedCost?: {
    amount: number;
    currency: string;
  };
  notes?: string;
  healingMeta?: {
    isHealed?: boolean;
    replacedItemId?: string;
    healingReason?: string;
    healedAt?: string;
  };
};

export type TravelAdvisory = {
  country: string;
  rank?: number;
  advisoryUrl: string;
  advisoryLevel: number; // 1, 2, 3, or 4
  levelDescription: string;
  badgeColor?: 'green' | 'amber' | 'orange' | 'red' | string;
  summary: string;
  alertAreas?: string[];
  keyPrecautions?: string[];
  source?: string;
  challengeDetected?: boolean;
};

export type Trip = {
  _id: string;
  userId?: string | null;
  title: string;
  destination: string;
  destinationLocation: GeoPoint;
  documentId?: string | null;
  startDate: string;
  endDate: string;
  arrivalTime?: string | null;
  departureTime?: string | null;
  status: 'planning' | 'active' | 'completed' | 'cancelled';
  preferences?: {
    travelStyle?: string;
    pacing?: string;
    interests?: string[];
    customNotes?: string;
  };
  travelAdvisory?: TravelAdvisory | null;
  aiSummary?: string;
};

export type GenerateItineraryPayload = {
  destination: string;
  documentId?: string | null;
  planned_trip_dates?: {
    startDate: string;
    endDate: string;
  };
  startDate?: string;
  endDate?: string;
  arrivalTime?: string;
  departureTime?: string;
  preferences?: {
    travelStyle?: string;
    pacing?: string;
    interests?: string[];
  };
  apiKey?: string;
  userId?: string;
};

export type HealItineraryPayload = {
  tripId: string;
  currentLocation: {
    latitude: number;
    longitude: number;
  };
  currentTime: string;
  cannotAttendItemId: string;
  reason?: string;
  apiKey?: string;
};

