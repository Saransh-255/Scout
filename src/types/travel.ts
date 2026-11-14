import { TravelAdvisory } from './itinerary';

export type TravelData = {
  destination: string;
  documentId?: string | null;
  startDate: string; // ISO 8601 string, e.g. "2025-03-15"
  endDate: string;   // ISO 8601 string, e.g. "2025-03-22"
  arrivalTime?: string; // e.g. "14:00" or "2:00 PM"
  departureTime?: string; // e.g. "11:00" or "11:00 AM"
  pacing?: 'relaxed' | 'moderate' | 'intense';
  travelAdvisory?: TravelAdvisory | null;
};

export type DateField = 'start' | 'end';

