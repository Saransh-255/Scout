import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ItineraryCategory, ItineraryItem } from '@/types/itinerary';
import { ScheduleItemTimingStatus } from '@/utils/date';

type ItineraryItemCardProps = {
  item: ItineraryItem;
  onCannotAttend: (item: ItineraryItem) => void;
  isHealingThisItem: boolean;
  scheduleTiming?: ScheduleItemTimingStatus;
  isViewingToday?: boolean;
};

const CATEGORY_META: Record<
  ItineraryCategory,
  { label: string; icon: string; bg: string; text: string }
> = {
  sightseeing: { label: 'Sightseeing', icon: '🏛️', bg: '#eff6ff', text: '#1d4ed8' },
  activity: { label: 'Activity', icon: '🎯', bg: '#f0fdf4', text: '#15803d' },
  food: { label: 'Food & Dining', icon: '🍽️', bg: '#fff7ed', text: '#c2410c' },
  transit: { label: 'Transit', icon: '🚆', bg: '#f8fafc', text: '#475569' },
  lodging: { label: 'Lodging', icon: '🏨', bg: '#faf5ff', text: '#7e22ce' },
  relaxation: { label: 'Relaxation', icon: '🌿', bg: '#ecfdf5', text: '#047857' },
  nightlife: { label: 'Nightlife', icon: '🍸', bg: '#fdf2f8', text: '#be185d' },
  culture: { label: 'Culture & Art', icon: '🎨', bg: '#fef3c7', text: '#b45309' },
};

export const ItineraryItemCard = React.memo(function ItineraryItemCard({
  item,
  onCannotAttend,
  isHealingThisItem,
  scheduleTiming,
  isViewingToday,
}: ItineraryItemCardProps) {
  const cat = CATEGORY_META[item.category] || CATEGORY_META.activity;
  const isCannotAttend = item.status === 'cannot_attend' || item.status === 'skipped';
  const isHealed = item.status === 'healed';
  const isHappeningNow = scheduleTiming === 'happening_now' && !isCannotAttend;
  const isPast = scheduleTiming === 'past' && !isCannotAttend && !isHealed;

  return (
    <View
      style={[
        styles.card,
        isCannotAttend && styles.cardSkipped,
        isHappeningNow && styles.cardHappeningNow,
      ]}
    >
      {/* Top Header: Category Tag & Status Pill */}
      <View style={styles.topRow}>
        <View style={[styles.categoryBadge, { backgroundColor: cat.bg }]}>
          <Text style={styles.categoryIcon}>{cat.icon}</Text>
          <Text style={[styles.categoryLabel, { color: cat.text }]}>{cat.label}</Text>
        </View>

        {isHealed && (
          <View style={styles.healedBadge}>
            <Text style={styles.healedText}>✨ Recalculated</Text>
          </View>
        )}

        {isCannotAttend && (
          <View style={styles.skippedBadge}>
            <Text style={styles.skippedText}>✕ Skipped</Text>
          </View>
        )}

        {!isHealed && !isCannotAttend && isHappeningNow && (
          <View style={styles.happeningNowBadge}>
            <View style={styles.pulsingGreenDot} />
            <Text style={styles.happeningNowText}>LIVE • Happening Now</Text>
          </View>
        )}

        {!isHealed && !isCannotAttend && isPast && isViewingToday && (
          <View style={styles.pastBadge}>
            <Text style={styles.pastText}>✓ Completed</Text>
          </View>
        )}

        {!isHealed && !isCannotAttend && !isHappeningNow && (!isPast || !isViewingToday) && (
          <View style={styles.scheduledBadge}>
            <View style={styles.scheduledDot} />
            <Text style={styles.scheduledText}>
              {scheduleTiming === 'upcoming' && isViewingToday ? 'Upcoming' : 'Scheduled'}
            </Text>
          </View>
        )}
      </View>

      {/* Title & Place */}
      <Text style={[styles.title, isCannotAttend && styles.textStrikethrough]}>
        {item.title}
      </Text>

      <Text style={styles.placeName}>📍 {item.placeName}</Text>

      {item.address ? (
        <Text style={styles.address} numberOfLines={1}>
          {item.address}
        </Text>
      ) : null}

      {/* Description */}
      {item.description ? (
        <Text style={[styles.description, isCannotAttend && styles.descriptionDimmed]}>
          {item.description}
        </Text>
      ) : null}

      {/* Healing Meta Explanation (if recalculated) */}
      {isHealed && item.healingMeta?.healingReason ? (
        <View style={styles.healingReasonBox}>
          <Text style={styles.healingReasonText}>
            💡 {item.healingMeta.healingReason}
          </Text>
        </View>
      ) : null}

      {/* Bottom Footer: Times, Cost & "Cannot Attend" Action */}
      <View style={styles.footerRow}>
        <View style={styles.timeBlock}>
          <Text
            style={[
              styles.timeText,
              isHappeningNow && styles.timeTextHappeningNow,
            ]}
          >
            🕒 {item.startTime} – {item.endTime}
          </Text>
          <Text style={styles.durationText}>({item.durationMinutes}m)</Text>
        </View>

        {/* Cannot Attend / Skip Button (only if not already skipped) */}
        {!isCannotAttend && (
          <TouchableOpacity
            style={[styles.skipButton, isHealingThisItem && styles.skipButtonDisabled]}
            onPress={() => onCannotAttend(item)}
            disabled={isHealingThisItem}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            {isHealingThisItem ? (
              <View style={styles.loadingInline}>
                <ActivityIndicator size="small" color="#ef4444" />
                <Text style={styles.healingActionText}>Recalculating...</Text>
              </View>
            ) : (
              <Text style={styles.skipButtonText}>
                {scheduleTiming === 'past' ? 'could not attend?' : 'Cannot attend?'}
              </Text>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHappeningNow: {
    borderColor: '#16a34a',
    borderWidth: 2,
    backgroundColor: '#fbfdfb',
    shadowColor: '#16a34a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  cardSkipped: {
    backgroundColor: '#f8fafc',
    borderColor: '#cbd5e1',
    opacity: 0.75,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  categoryIcon: {
    fontSize: 12,
  },
  categoryLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  happeningNowBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#86efac',
    gap: 5,
  },
  pulsingGreenDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#16a34a',
  },
  happeningNowText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803d',
    letterSpacing: 0.2,
  },
  pastBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pastText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  scheduledBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 5,
  },
  scheduledDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#3b82f6',
  },
  scheduledText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  healedBadge: {
    backgroundColor: '#faf5ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9d5ff',
  },
  healedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#7e22ce',
  },
  skippedBadge: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fca5a5',
  },
  skippedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#b91c1c',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
    lineHeight: 22,
  },
  textStrikethrough: {
    textDecorationLine: 'line-through',
    color: '#94a3b8',
  },
  placeName: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
    marginBottom: 4,
  },
  address: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 6,
  },
  description: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
    marginBottom: 8,
  },
  descriptionDimmed: {
    color: '#94a3b8',
  },
  healingReasonBox: {
    backgroundColor: '#f5f3ff',
    borderRadius: 8,
    padding: 8,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#8b5cf6',
  },
  healingReasonText: {
    fontSize: 12,
    color: '#6d28d9',
    lineHeight: 16,
    fontWeight: '500',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    marginTop: 2,
  },
  timeBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  timeTextHappeningNow: {
    color: '#15803d',
    fontWeight: '700',
  },
  durationText: {
    fontSize: 11,
    color: '#94a3b8',
  },
  skipButton: {
    backgroundColor: '#fef2f2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  skipButtonDisabled: {
    opacity: 0.6,
  },
  skipButtonText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#dc2626',
  },
  loadingInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  healingActionText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#ef4444',
  },
});

