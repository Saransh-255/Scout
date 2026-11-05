import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ItineraryCategory, ItineraryItem } from '@/types/itinerary';

type ItineraryItemCardProps = {
  item: ItineraryItem;
  onCannotAttend: (item: ItineraryItem) => void;
  isHealingThisItem: boolean;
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
}: ItineraryItemCardProps) {
  const cat = CATEGORY_META[item.category] || CATEGORY_META.activity;
  const isCannotAttend = item.status === 'cannot_attend' || item.status === 'skipped';
  const isHealed = item.status === 'healed';

  return (
    <View style={[styles.card, isCannotAttend && styles.cardSkipped]}>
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

        {!isHealed && !isCannotAttend && (
          <View style={styles.scheduledBadge}>
            <View style={styles.scheduledDot} />
            <Text style={styles.scheduledText}>Scheduled</Text>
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
          <Text style={styles.timeText}>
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
              <Text style={styles.skipButtonText}>Cannot attend?</Text>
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
  scheduledBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 5,
  },
  scheduledDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
  scheduledText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  healedBadge: {
    backgroundColor: '#f3e8ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  healedText: {
    fontSize: 11,
    color: '#7e22ce',
    fontWeight: '700',
  },
  skippedBadge: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  skippedText: {
    fontSize: 11,
    color: '#b91c1c',
    fontWeight: '700',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
    lineHeight: 22,
  },
  textStrikethrough: {
    textDecorationLine: 'line-through',
    color: '#64748b',
  },
  placeName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563eb',
    marginBottom: 4,
  },
  address: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
    marginBottom: 12,
  },
  descriptionDimmed: {
    color: '#94a3b8',
  },
  healingReasonBox: {
    backgroundColor: '#faf5ff',
    borderLeftWidth: 3,
    borderLeftColor: '#9333ea',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginBottom: 12,
  },
  healingReasonText: {
    fontSize: 12,
    color: '#6b21a8',
    lineHeight: 17,
    fontWeight: '500',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  timeBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  durationText: {
    fontSize: 12,
    color: '#64748b',
  },
  skipButton: {
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  skipButtonDisabled: {
    opacity: 0.6,
  },
  skipButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#e11d48',
  },
  loadingInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  healingActionText: {
    fontSize: 11,
    color: '#e11d48',
    fontWeight: '600',
  },
});

