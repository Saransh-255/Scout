import { ItineraryItem, Trip } from '@/types/itinerary';
import { TravelData } from '@/types/travel';
import { SavedItineraryData } from '@/utils/storage';

export type MessageRole = 'user' | 'assistant';

export type Message = {
  role: MessageRole;
  content: string;
  imageUri?: string;
  imageMimeType?: string;
  timestamp?: string;
};

export type ActiveTripContext = {
  destination: string;
  startDate?: string;
  endDate?: string;
  arrivalTime?: string;
  departureTime?: string;
  activeDayNumber?: number;
  totalDays?: number;
  todayDateFormatted?: string;
  todayActivities?: Array<
    | string
    | {
        title: string;
        placeName?: string;
        startTime?: string;
        endTime?: string;
        category?: string;
      }
  >;
  pacing?: string;
  preferences?: {
    interests?: string[];
    travelStyle?: string;
  };
  tripTitle?: string;
  statusType?: 'active' | 'upcoming' | 'completed';
  statusText?: string;
  daysUntilTrip?: number;
  currentDayOfTrip?: number | null;
  happeningNowActivity?: {
    title: string;
    placeName?: string;
    startTime?: string;
    endTime?: string;
    category?: string;
  } | null;
  nextUpcomingActivities?: Array<{
    title: string;
    placeName?: string;
    startTime?: string;
    endTime?: string;
    category?: string;
  }>;
  completedActivities?: Array<{
    title: string;
    placeName?: string;
    startTime?: string;
    endTime?: string;
    category?: string;
  }>;
  allItineraryItems?: ItineraryItem[];
};

export type ChatContextInput =
  | SavedItineraryData
  | TravelData
  | {
      travelData?: TravelData | null;
      trip?: Trip | null;
      itineraryItems?: ItineraryItem[] | null;
      savedItinerary?: SavedItineraryData | null;
      healingSummary?: string | null;
      currentDate?: Date;
    };


