import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TravelData } from '@/types/travel';
import { formatDisplayDate, getItineraryDateTracking } from '@/utils/date';

export type ChatHeaderProps = {
  travelData?: TravelData | null;
  activeDestination?: string | null;
  activeStartDate?: string | null;
  activeEndDate?: string | null;
  onChangeKey: () => void;
  onPressCamera?: () => void;
};

export function ChatHeader({
  travelData,
  activeDestination,
  activeStartDate,
  activeEndDate,
  onChangeKey,
  onPressCamera,
}: ChatHeaderProps) {
  const destination = (activeDestination || travelData?.destination || '').trim();
  const startDate = activeStartDate || travelData?.startDate;
  const endDate = activeEndDate || travelData?.endDate;
  const hasDates = Boolean(startDate && endDate);

  const dateTracking = useMemo(() => {
    if (!startDate || !endDate) return null;
    try {
      return getItineraryDateTracking(startDate, endDate);
    } catch {
      return null;
    }
  }, [startDate, endDate]);

  return (
    <View style={styles.header}>
      <View style={styles.titleCol}>
        <View style={styles.brandRow}>
          <Text style={styles.headerTitle}>Scout</Text>
          <View style={styles.liveIndicator} />
        </View>

        {destination ? (
          <View style={styles.badgeRow}>
            <View style={styles.locationPill}>
              <Text style={styles.locationIcon}>📍</Text>
              <Text style={styles.destinationText} numberOfLines={1}>
                {destination}
              </Text>
            </View>

            {dateTracking?.isTripActive && (
              <View style={styles.activeDayPill}>
                <View style={styles.activeDayDot} />
                <Text style={styles.activeDayPillText}>Day {dateTracking.currentDayOfTrip}</Text>
              </View>
            )}

            {hasDates ? (
              <Text style={styles.datesBadge} numberOfLines={1}>
                {formatDisplayDate(startDate!)} – {formatDisplayDate(endDate!)}
              </Text>
            ) : null}
          </View>
        ) : (
          <Text style={styles.noDestinationText} numberOfLines={1}>
            📍 Select a destination to begin
          </Text>
        )}
      </View>

      <View style={styles.actionsRow}>
        {onPressCamera && (
          <TouchableOpacity
            style={styles.lensHeaderBtn}
            onPress={onPressCamera}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.lensHeaderIcon}>📷</Text>
            <Text style={styles.lensHeaderText}>Lens</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.changeKeyBtn}
          onPress={onChangeKey}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.changeKeyText}>Change Key</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    backgroundColor: '#ffffff',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lensHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderWidth: 1.5,
    borderColor: '#3b82f6',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  lensHeaderIcon: {
    fontSize: 13,
  },
  lensHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  titleCol: {
    flex: 1,
    marginRight: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  liveIndicator: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10b981',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    flexWrap: 'wrap',
    gap: 6,
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    maxWidth: '65%',
  },
  locationIcon: {
    fontSize: 11,
    marginRight: 4,
  },
  destinationText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  activeDayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dcfce7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#86efac',
    gap: 4,
  },
  activeDayDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#16a34a',
  },
  activeDayPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803d',
    letterSpacing: 0.2,
  },
  datesBadge: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  noDestinationText: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 4,
    fontWeight: '500',
  },
  changeKeyBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: '#f8fafc',
  },
  changeKeyText: {
    fontSize: 13,
    color: '#2563eb',
    fontWeight: '600',
  },
});
