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
};

