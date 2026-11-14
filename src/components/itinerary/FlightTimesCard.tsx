import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

type FlightTimesCardProps = {
  arrivalTime: string;
  departureTime: string;
  onChangeArrivalTime: (time: string) => void;
  onChangeDepartureTime: (time: string) => void;
  disabled?: boolean;
};

const ARRIVAL_PRESETS = [
  { label: '🌅 Morning', time: '09:00' },
  { label: '☀️ Mid-day', time: '12:00' },
  { label: '🌤️ Afternoon', time: '15:00' },
  { label: '🌆 Evening', time: '18:30' },
  { label: '🌙 Night', time: '21:30' },
];

const DEPARTURE_PRESETS = [
  { label: '☕ Early', time: '08:00' },
  { label: '🌤️ Morning', time: '11:00' },
  { label: '☀️ Afternoon', time: '14:30' },
  { label: '🌆 Evening', time: '18:00' },
  { label: '🌙 Night', time: '21:30' },
];

export function FlightTimesCard({
  arrivalTime,
  departureTime,
  onChangeArrivalTime,
  onChangeDepartureTime,
  disabled = false,
}: FlightTimesCardProps) {
  return (
    <View style={styles.cardContainer}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>✈️ Arrival & Departure Schedule</Text>
        <Text style={styles.sectionBadge}>Dynamic Timing</Text>
      </View>
      <Text style={styles.sectionSubtitle}>
        Day 1 only schedules activities after you arrive. Your departure day wraps up with buffer for transit.
      </Text>

      {/* Arrival Time Block */}
      <View style={styles.timeSection}>
        <View style={styles.timeLabelRow}>
          <Text style={styles.timeLabel}>🛬 Day 1 Arrival Time</Text>
          <View style={styles.timeInputWrapper}>
            <TextInput
              style={styles.timeInput}
              value={arrivalTime}
              onChangeText={onChangeArrivalTime}
              placeholder="14:00"
              placeholderTextColor="#94a3b8"
              editable={!disabled}
              maxLength={5}
            />
          </View>
        </View>

        {/* Preset Chips */}
        <View style={styles.chipsRow}>
          {ARRIVAL_PRESETS.map((preset) => {
            const isSelected = arrivalTime.trim() === preset.time;
            return (
              <TouchableOpacity
                key={preset.time}
                style={[styles.presetChip, isSelected && styles.presetChipSelected]}
                onPress={() => onChangeArrivalTime(preset.time)}
                disabled={disabled}
              >
                <Text
                  style={[
                    styles.presetChipText,
                    isSelected && styles.presetChipTextSelected,
                  ]}
                >
                  {preset.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.divider} />

      {/* Departure Time Block */}
      <View style={styles.timeSection}>
        <View style={styles.timeLabelRow}>
          <Text style={styles.timeLabel}>🛫 Final Day Departure Hour</Text>
          <View style={styles.timeInputWrapper}>
            <TextInput
              style={styles.timeInput}
              value={departureTime}
              onChangeText={onChangeDepartureTime}
              placeholder="11:00"
              placeholderTextColor="#94a3b8"
              editable={!disabled}
              maxLength={5}
            />
          </View>
        </View>

        {/* Preset Chips */}
        <View style={styles.chipsRow}>
          {DEPARTURE_PRESETS.map((preset) => {
            const isSelected = departureTime.trim() === preset.time;
            return (
              <TouchableOpacity
                key={preset.time}
                style={[styles.presetChip, isSelected && styles.presetChipSelected]}
                onPress={() => onChangeDepartureTime(preset.time)}
                disabled={disabled}
              >
                <Text
                  style={[
                    styles.presetChipText,
                    isSelected && styles.presetChipTextSelected,
                  ]}
                >
                  {preset.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  sectionBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2563eb',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 16,
    marginBottom: 14,
  },
  timeSection: {
    marginVertical: 4,
  },
  timeLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  timeLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  timeInputWrapper: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  timeInput: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    width: 58,
    textAlign: 'center',
    padding: 0,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  presetChipSelected: {
    backgroundColor: '#eff6ff',
    borderColor: '#3b82f6',
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  presetChipTextSelected: {
    color: '#1d4ed8',
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 12,
  },
});

