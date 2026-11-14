export function formatDisplayDate(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function toISODateString(d: Date): string {
  return d.toISOString().split('T')[0];
}

export function calculateNights(startDate: Date | string, endDate: Date | string): number {
  const start = typeof startDate === 'string' ? new Date(startDate) : startDate;
  const end = typeof endDate === 'string' ? new Date(endDate) : endDate;
  const diffTime = end.getTime() - start.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

// ── Date Tracking & Active Schedule Utilities ─────────────────────────────────

export type ItineraryDayDateInfo = {
  dayNumber: number;
  date: Date;
  dateIso: string;
  dateShort: string;
  dateFormatted: string;
  isToday: boolean;
};

export type ItineraryDateTracking = {
  todayFormatted: string;
  todayDateString: string;
  isTripActive: boolean;
  isUpcoming: boolean;
  isPast: boolean;
  activeDayNumber: number;
  daysUntilTrip: number;
  currentDayOfTrip: number | null;
  totalDays: number;
  statusText: string;
  statusType: 'active' | 'upcoming' | 'completed';
  dayDateMap: Record<number, ItineraryDayDateInfo>;
};

export type ScheduleItemTimingStatus = 'happening_now' | 'upcoming' | 'past';

/**
 * Normalizes date to midnight 00:00:00 in local timezone for reliable calendar day comparisons.
 */
export function parseLocalDate(dateInput: Date | string): Date {
  if (typeof dateInput === 'string') {
    const datePart = dateInput.split('T')[0].trim();
    const parts = datePart.split('-');
    if (parts.length === 3) {
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2], 10);
      if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
        return new Date(y, m, d);
      }
    }
  }
  const d = new Date(dateInput);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Returns formatted short date, e.g. "Nov 14" or "Sat, Nov 14".
 */
export function formatShortDate(dateInput: Date | string, includeDayOfWeek = false): string {
  const d = parseLocalDate(dateInput);
  return d.toLocaleDateString('en-US', {
    weekday: includeDayOfWeek ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Returns the calendar Date for a given 1-based dayNumber of the trip.
 */
export function getDateForDayNumber(startDate: Date | string, dayNumber: number): Date {
  const start = parseLocalDate(startDate);
  const result = new Date(start);
  result.setDate(result.getDate() + Math.max(0, dayNumber - 1));
  return result;
}

/**
 * Computes full date tracking for an itinerary relative to current/given date.
 */
export function getItineraryDateTracking(
  startDateInput: Date | string,
  endDateInput: Date | string,
  currentDateInput: Date = new Date(),
  availableDayNumbers?: number[]
): ItineraryDateTracking {
  const today = parseLocalDate(currentDateInput);
  const start = parseLocalDate(startDateInput);
  const end = parseLocalDate(endDateInput);

  const oneDayMs = 24 * 60 * 60 * 1000;
  const diffDaysFromStart = Math.round((today.getTime() - start.getTime()) / oneDayMs);
  const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / oneDayMs) + 1);

  const isUpcoming = diffDaysFromStart < 0;
  const isTripActive = diffDaysFromStart >= 0 && diffDaysFromStart < totalDays;
  const isPast = diffDaysFromStart >= totalDays;

  let computedActiveDay = 1;
  let currentDayOfTrip: number | null = null;
  let statusType: 'active' | 'upcoming' | 'completed' = 'upcoming';
  let statusText = '';
  let daysUntilTrip = 0;

  if (isTripActive) {
    currentDayOfTrip = diffDaysFromStart + 1;
    computedActiveDay = currentDayOfTrip;
    statusType = 'active';
    statusText = `🟢 Day ${currentDayOfTrip} of ${totalDays} • Happening Today`;
  } else if (isUpcoming) {
    daysUntilTrip = Math.abs(diffDaysFromStart);
    computedActiveDay = 1;
    statusType = 'upcoming';
    statusText =
      daysUntilTrip === 1
        ? '⏳ Starts tomorrow'
        : `⏳ Starts in ${daysUntilTrip} days (${formatShortDate(start)})`;
  } else {
    computedActiveDay = totalDays;
    statusType = 'completed';
    statusText = '✅ Trip Completed';
  }

  // If specific availableDayNumbers are provided (e.g. from generated items), align to them
  if (availableDayNumbers && availableDayNumbers.length > 0) {
    if (!availableDayNumbers.includes(computedActiveDay)) {
      if (isPast) {
        computedActiveDay = availableDayNumbers[availableDayNumbers.length - 1];
      } else if (isUpcoming) {
        computedActiveDay = availableDayNumbers[0];
      } else {
        const closest = availableDayNumbers.reduce((prev, curr) =>
          Math.abs(curr - computedActiveDay) < Math.abs(prev - computedActiveDay) ? curr : prev
        );
        computedActiveDay = closest;
      }
    }
  }

  // Build day-to-date mapping
  const daysToMap = new Set<number>();
  for (let d = 1; d <= totalDays; d++) daysToMap.add(d);
  if (availableDayNumbers) {
    for (const d of availableDayNumbers) daysToMap.add(d);
  }

  const dayDateMap: Record<number, ItineraryDayDateInfo> = {};
  for (const dayNum of daysToMap) {
    const dayDate = getDateForDayNumber(start, dayNum);
    const isDayToday = dayDate.getTime() === today.getTime();
    dayDateMap[dayNum] = {
      dayNumber: dayNum,
      date: dayDate,
      dateIso: toISODateString(dayDate),
      dateShort: formatShortDate(dayDate),
      dateFormatted: dayDate.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      isToday: isDayToday,
    };
  }

  return {
    todayFormatted: today.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }),
    todayDateString: toISODateString(today),
    isTripActive,
    isUpcoming,
    isPast,
    activeDayNumber: computedActiveDay,
    daysUntilTrip,
    currentDayOfTrip,
    totalDays,
    statusText,
    statusType,
    dayDateMap,
  };
}

/**
 * Parses time string like "09:30" or "9:30 AM" into minutes from midnight.
 */
export function parseTimeToMinutes(timeStr?: string): number {
  if (!timeStr) return 0;
  const cleaned = timeStr.trim().toLowerCase();
  const isPM = cleaned.includes('pm');
  const isAM = cleaned.includes('am');
  const timeOnly = cleaned.replace(/am|pm/g, '').trim();
  const parts = timeOnly.split(':');
  let hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;

  if (isPM && hours < 12) hours += 12;
  if (isAM && hours === 12) hours = 0;

  return hours * 60 + minutes;
}

/**
 * Calculates whether an itinerary item is currently happening, upcoming, or in the past
 * with respect to the schedule on that day.
 */
export function getItemScheduleTiming(
  startTime?: string,
  endTime?: string,
  dayIsToday = false,
  dayIsPast = false,
  dayIsFuture = false,
  now: Date = new Date()
): ScheduleItemTimingStatus {
  if (dayIsPast) return 'past';
  if (dayIsFuture) return 'upcoming';

  if (!dayIsToday) {
    return 'upcoming';
  }

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);

  if (currentMinutes >= startMin && currentMinutes <= endMin) {
    return 'happening_now';
  }
  if (currentMinutes < startMin) {
    return 'upcoming';
  }
  return 'past';
}


