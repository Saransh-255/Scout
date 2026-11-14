import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ItineraryItem, Trip } from '@/types/itinerary';
import {
  formatDisplayDate,
  getItemScheduleTiming,
  getItineraryDateTracking,
  parseLocalDate,
} from '@/utils/date';
import { ItineraryItemCard } from './ItineraryItemCard';
import { TravelAdvisoryCard } from './TravelAdvisoryCard';

type ItineraryTimelineProps = {
  trip: Trip;
  items: ItineraryItem[];
  onCannotAttend: (item: ItineraryItem) => void;
  healingItemId: string | null;
  healingSummary: string | null;
  onResetTrip: () => void;
};

export function ItineraryTimeline({
  trip,
  items,
  onCannotAttend,
  healingItemId,
  healingSummary,
  onResetTrip,
}: ItineraryTimelineProps) {
  // Track clock time ticks to keep live schedule indicators accurate
  const [, setTimeTick] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeTick(Date.now());
    }, 60000); // refresh every minute
    return () => clearInterval(timer);
  }, []);

  // Extract unique day numbers available in items
  const dayNumbers = useMemo(() => {
    const days = Array.from(new Set(items.map((i) => i.dayNumber))).sort((a, b) => a - b);
    return days.length > 0 ? days : [1];
  }, [items]);

  // Compute live date tracking relative to the itinerary schedule
  const dateTracking = useMemo(() => {
    return getItineraryDateTracking(trip.startDate, trip.endDate, new Date(), dayNumbers);
  }, [trip.startDate, trip.endDate, dayNumbers]);

  // Default the view directly to the active day of the trip
  const [selectedDay, setSelectedDay] = useState<number>(dateTracking.activeDayNumber);

  // Sync selectedDay whenever the active trip or calculated active day updates
  useEffect(() => {
    if (dateTracking.activeDayNumber) {
      setSelectedDay(dateTracking.activeDayNumber);
    }
  }, [dateTracking.activeDayNumber, trip._id]);

  // Filter items for the selected day and order them
  const currentDayItems = useMemo(() => {
    return items
      .filter((i) => i.dayNumber === selectedDay)
      .sort((a, b) => a.orderIndex - b.orderIndex);
  }, [items, selectedDay]);

  const selectedDayInfo = dateTracking.dayDateMap[selectedDay];
  const isViewingToday = selectedDayInfo?.isToday ?? false;
  const todayMidnight = parseLocalDate(new Date()).getTime();
  const isSelectedDayPast = selectedDayInfo
    ? selectedDayInfo.date.getTime() < todayMidnight
    : false;
  const isSelectedDayFuture = selectedDayInfo
    ? selectedDayInfo.date.getTime() > todayMidnight
    : false;

  return (
    <View style={styles.container}>
      {/* Trip Overview & Date Tracking Card */}
      <View style={styles.tripHeaderCard}>
        <View style={styles.tripHeaderTop}>
          <View style={styles.tripTitleCol}>
            <Text style={styles.tripTitle}>{trip.title}</Text>
            <Text style={styles.tripDates}>
              🗓️ {formatDisplayDate(trip.startDate)} – {formatDisplayDate(trip.endDate)}
            </Text>
          </View>
          <TouchableOpacity style={styles.newTripBtn} onPress={onResetTrip}>
            <Text style={styles.newTripBtnText}>+ New</Text>
          </TouchableOpacity>
        </View>

        {/* Live Date Tracking Banner */}
        <View style={styles.dateTrackingRow}>
          <View
            style={[
              styles.statusPill,
              dateTracking.statusType === 'active' && styles.statusPillActive,
              dateTracking.statusType === 'upcoming' && styles.statusPillUpcoming,
              dateTracking.statusType === 'completed' && styles.statusPillCompleted,
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                dateTracking.statusType === 'active' && styles.statusPillTextActive,
                dateTracking.statusType === 'upcoming' && styles.statusPillTextUpcoming,
                dateTracking.statusType === 'completed' && styles.statusPillTextCompleted,
              ]}
            >
              {dateTracking.statusText}
            </Text>
          </View>

          <Text style={styles.todayDateText}>
            Today: {dateTracking.todayFormatted}
          </Text>
        </View>

        {trip.aiSummary ? (
          <Text style={styles.tripSummary}>{trip.aiSummary}</Text>
        ) : null}
      </View>

      {/* Official State Department Travel Advisory Highlight */}
      {trip.travelAdvisory ? (
        <TravelAdvisoryCard advisory={trip.travelAdvisory} />
      ) : null}

      {/* Real-time Healing Notification Banner */}
      {healingSummary ? (
        <View style={styles.healingBanner}>
          <Text style={styles.healingBannerIcon}>⚡</Text>
          <View style={styles.healingBannerContent}>
            <Text style={styles.healingBannerTitle}>Schedule Healed in Real-Time</Text>
            <Text style={styles.healingBannerText}>{healingSummary}</Text>
          </View>
        </View>
      ) : null}

      {/* Day Selector Pills with Calendar Dates */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dayTabsContainer}
      >
        {dayNumbers.map((day) => {
          const isActive = day === selectedDay;
          const dayItems = items.filter((i) => i.dayNumber === day);
          const hasHealed = dayItems.some((i) => i.status === 'healed');
          const dayInfo = dateTracking.dayDateMap[day];
          const isTodayTab = dayInfo?.isToday ?? false;

          return (
            <TouchableOpacity
              key={day}
              style={[
                styles.dayTab,
                isActive && styles.dayTabActive,
                isTodayTab && !isActive && styles.dayTabTodayInactive,
                isTodayTab && isActive && styles.dayTabTodayActive,
              ]}
              onPress={() => setSelectedDay(day)}
            >
              <View style={styles.dayTabContent}>
                <View style={styles.dayTabHeaderRow}>
                  <Text
                    style={[
                      styles.dayTabText,
                      isActive && styles.dayTabTextActive,
                      isTodayTab && !isActive && styles.dayTabTextToday,
                    ]}
                  >
                    Day {day}
                  </Text>
                  {isTodayTab && (
                    <View
                      style={[
                        styles.todayBadge,
                        isActive ? styles.todayBadgeActive : styles.todayBadgeInactive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.todayBadgeText,
                          isActive ? styles.todayBadgeTextActive : styles.todayBadgeTextInactive,
                        ]}
                      >
                        TODAY
                      </Text>
                    </View>
                  )}
                  {hasHealed && <View style={styles.healedIndicatorDot} />}
                </View>
                {dayInfo?.dateShort ? (
                  <Text
                    style={[
                      styles.dayTabDateText,
                      isActive && styles.dayTabDateTextActive,
                      isTodayTab && !isActive && styles.dayTabDateTextToday,
                    ]}
                  >
                    {dayInfo.dateShort}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Active Day Schedule Header & Quick Jump */}
      <View style={styles.activeDayHeaderBar}>
        <View style={styles.activeDayInfoCol}>
          <View style={styles.activeDayTitleRow}>
            <Text style={styles.activeDayTitle}>
              Day {selectedDay} Schedule
            </Text>
            {isViewingToday && (
              <View style={styles.liveActiveIndicatorPill}>
                <View style={styles.liveDot} />
                <Text style={styles.liveActiveIndicatorText}>ACTIVE TODAY</Text>
              </View>
            )}
          </View>
          <Text style={styles.activeDayDateSubtitle}>
            {selectedDayInfo?.dateFormatted || formatDisplayDate(trip.startDate)}
          </Text>
        </View>

        {!isViewingToday && dateTracking.isTripActive && (
          <TouchableOpacity
            style={styles.jumpToActiveDayBtn}
            onPress={() => setSelectedDay(dateTracking.activeDayNumber)}
          >
            <Text style={styles.jumpToActiveDayBtnText}>
              ⚡ Jump to Today (Day {dateTracking.activeDayNumber})
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Vertical Timeline */}
      <View style={styles.timelineList}>
        {currentDayItems.length === 0 ? (
          <View style={styles.emptyDayBox}>
            <Text style={styles.emptyDayText}>No scheduled items for Day {selectedDay}.</Text>
          </View>
        ) : (
          currentDayItems.map((item, index) => {
            const isLast = index === currentDayItems.length - 1;
            const isHealed = item.status === 'healed';
            const isSkipped = item.status === 'cannot_attend' || item.status === 'skipped';

            const scheduleTiming = getItemScheduleTiming(
              item.startTime,
              item.endTime,
              isViewingToday,
              isSelectedDayPast,
              isSelectedDayFuture,
              new Date()
            );

            const isHappeningNow = scheduleTiming === 'happening_now' && !isSkipped;

            let nodeColor = '#3b82f6'; // default blue
            if (isHappeningNow) nodeColor = '#16a34a'; // live emerald green
            else if (isHealed) nodeColor = '#9333ea'; // purple
            else if (isSkipped) nodeColor = '#94a3b8'; // gray
            else if (scheduleTiming === 'past' && isViewingToday) nodeColor = '#64748b'; // past completed

            return (
              <View key={item._id || index} style={styles.timelineRow}>
                {/* Left Track Column */}
                <View style={styles.trackCol}>
                  <View
                    style={[
                      styles.milestoneNode,
                      { borderColor: nodeColor },
                      isHappeningNow && styles.milestoneNodeHappeningNow,
                    ]}
                  >
                    <View
                      style={[
                        styles.milestoneDot,
                        { backgroundColor: nodeColor },
                        isHappeningNow && styles.milestoneDotHappeningNow,
                      ]}
                    />
                  </View>
                  {!isLast && <View style={styles.verticalLine} />}
                </View>

                {/* Right Item Card Column */}
                <View style={styles.cardCol}>
                  <ItineraryItemCard
                    item={item}
                    onCannotAttend={onCannotAttend}
                    isHealingThisItem={healingItemId === item._id}
                    scheduleTiming={scheduleTiming}
                    isViewingToday={isViewingToday}
                  />
                </View>
              </View>
            );
          })
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 40,
  },
  tripHeaderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
  },
  tripHeaderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  tripTitleCol: {
    flex: 1,
    marginRight: 12,
  },
  tripTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  tripDates: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 3,
    fontWeight: '500',
  },
  newTripBtn: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  newTripBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563eb',
  },
  dateTrackingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    marginTop: 4,
    marginBottom: 6,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  statusPillActive: {
    backgroundColor: '#dcfce7',
    borderWidth: 1,
    borderColor: '#86efac',
  },
  statusPillUpcoming: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  statusPillCompleted: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  statusPillTextActive: {
    color: '#15803d',
  },
  statusPillTextUpcoming: {
    color: '#1d4ed8',
  },
  statusPillTextCompleted: {
    color: '#475569',
  },
  todayDateText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  tripSummary: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
    marginTop: 6,
  },
  healingBanner: {
    flexDirection: 'row',
    backgroundColor: '#faf5ff',
    borderWidth: 1.5,
    borderColor: '#d8b4fe',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    alignItems: 'flex-start',
    gap: 10,
  },
  healingBannerIcon: {
    fontSize: 20,
  },
  healingBannerContent: {
    flex: 1,
  },
  healingBannerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#7e22ce',
    marginBottom: 2,
  },
  healingBannerText: {
    fontSize: 13,
    color: '#6b21a8',
    lineHeight: 18,
  },
  dayTabsContainer: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 14,
  },
  dayTab: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    minWidth: 84,
  },
  dayTabActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  dayTabTodayInactive: {
    borderColor: '#16a34a',
    backgroundColor: '#f0fdf4',
  },
  dayTabTodayActive: {
    backgroundColor: '#15803d',
    borderColor: '#15803d',
  },
  dayTabContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayTabHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dayTabText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  dayTabTextActive: {
    color: '#ffffff',
  },
  dayTabTextToday: {
    color: '#15803d',
  },
  todayBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  todayBadgeInactive: {
    backgroundColor: '#dcfce7',
  },
  todayBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  todayBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  todayBadgeTextInactive: {
    color: '#166534',
  },
  todayBadgeTextActive: {
    color: '#ffffff',
  },
  dayTabDateText: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
    fontWeight: '500',
  },
  dayTabDateTextActive: {
    color: 'rgba(255, 255, 255, 0.85)',
  },
  dayTabDateTextToday: {
    color: '#16a34a',
  },
  healedIndicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#a855f7',
  },
  activeDayHeaderBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  activeDayInfoCol: {
    flex: 1,
  },
  activeDayTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activeDayTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  liveActiveIndicatorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#16a34a',
  },
  liveActiveIndicatorText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#15803d',
    letterSpacing: 0.3,
  },
  activeDayDateSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  jumpToActiveDayBtn: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  jumpToActiveDayBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563eb',
  },
  timelineList: {
    marginTop: 4,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  trackCol: {
    width: 28,
    alignItems: 'center',
    marginRight: 10,
  },
  milestoneNode: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
    zIndex: 2,
  },
  milestoneNodeHappeningNow: {
    borderColor: '#16a34a',
    backgroundColor: '#dcfce7',
    transform: [{ scale: 1.15 }],
  },
  milestoneDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  milestoneDotHappeningNow: {
    backgroundColor: '#16a34a',
  },
  verticalLine: {
    flex: 1,
    width: 2,
    backgroundColor: '#e2e8f0',
    marginTop: -2,
    marginBottom: -2,
  },
  cardCol: {
    flex: 1,
  },
  emptyDayBox: {
    backgroundColor: '#ffffff',
    padding: 30,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
  },
  emptyDayText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
});

