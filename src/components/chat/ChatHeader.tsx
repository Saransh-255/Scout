import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TravelData } from '@/types/travel';
import { formatDisplayDate } from '@/utils/date';

type ChatHeaderProps = {
  travelData?: TravelData | null;
  onChangeKey: () => void;
};

export function ChatHeader({ travelData, onChangeKey }: ChatHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.titleCol}>
        <Text style={styles.headerTitle}>Scout</Text>
        {travelData?.destination ? (
          <Text style={styles.tripBadge} numberOfLines={1}>
            📍 {travelData.destination} ({formatDisplayDate(travelData.startDate)} – {formatDisplayDate(travelData.endDate)})
          </Text>
        ) : null}
      </View>
      <TouchableOpacity onPress={onChangeKey} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Text style={styles.changeKeyText}>Change Key</Text>
      </TouchableOpacity>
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
  titleCol: {
    flex: 1,
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  tripBadge: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '500',
  },
  changeKeyText: {
    fontSize: 14,
    color: '#2563eb',
    fontWeight: '600',
  },
});

