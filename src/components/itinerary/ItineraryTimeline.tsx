import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ItineraryItem, Trip } from '@/types/itinerary';
import { formatDisplayDate } from '@/utils/date';
import { ItineraryItemCard } from './ItineraryItemCard';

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
  // Extract unique day numbers available in items
  const dayNumbers = useMemo(() => {
    const days = Array.from(new Set(items.map((i) => i.dayNumber))).sort((a, b) => a - b);
    return days.length > 0 ? days : [1];
  }, [items]);

  const [selectedDay, setSelectedDay] = useState<number>(dayNumbers[0] || 1);

  // Filter items for the selected day and order them
  const currentDayItems = useMemo(() => {
    return items
      .filter((i) => i.dayNumber === selectedDay)
      .sort((a, b) => a.orderIndex - b.orderIndex);
  }, [items, selectedDay]);

  return (
    <View style={styles.container}>
      {/* Trip Overview Card */}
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

        {trip.aiSummary ? (
          <Text style={styles.tripSummary}>{trip.aiSummary}</Text>
        ) : null}
      </View>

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

      {/* Day Selector Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dayTabsContainer}
      >
        {dayNumbers.map((day) => {
          const isActive = day === selectedDay;
          const dayItems = items.filter((i) => i.dayNumber === day);
          const hasHealed = dayItems.some((i) => i.status === 'healed');

          return (
            <TouchableOpacity
              key={day}
              style={[styles.dayTab, isActive && styles.dayTabActive]}
              onPress={() => setSelectedDay(day)}
            >
              <Text style={[styles.dayTabText, isActive && styles.dayTabTextActive]}>
                Day {day}
              </Text>
              {hasHealed && <View style={styles.healedIndicatorDot} />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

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

            let nodeColor = '#3b82f6'; // default blue
            if (isHealed) nodeColor = '#9333ea'; // purple
            if (isSkipped) nodeColor = '#94a3b8'; // gray

            return (
              <View key={item._id || index} style={styles.timelineRow}>
                {/* Left Track Column */}
                <View style={styles.trackCol}>
                  <View style={[styles.milestoneNode, { borderColor: nodeColor }]}>
                    <View style={[styles.milestoneDot, { backgroundColor: nodeColor }]} />
                  </View>
                  {!isLast && <View style={styles.verticalLine} />}
                </View>

                {/* Right Item Card Column */}
                <View style={styles.cardCol}>
                  <ItineraryItemCard
                    item={item}
                    onCannotAttend={onCannotAttend}
                    isHealingThisItem={healingItemId === item._id}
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
    marginBottom: 8,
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  dayTabActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  dayTabText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  dayTabTextActive: {
    color: '#ffffff',
  },
  healedIndicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#a855f7',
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
  milestoneDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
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

