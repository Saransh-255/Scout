export type TravelData = {
  destination: string;
  documentId?: string | null;
  startDate: string; // ISO 8601 string, e.g. "2025-03-15"
  endDate: string;   // ISO 8601 string, e.g. "2025-03-22"
  pacing?: 'relaxed' | 'moderate' | 'intense';
};

export type DateField = 'start' | 'end';

