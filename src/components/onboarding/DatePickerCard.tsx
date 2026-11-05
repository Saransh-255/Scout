import DateTimePicker, { DateTimePickerChangeEvent } from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { DateField } from '@/types/travel';
import { calculateNights, formatDisplayDate } from '@/utils/date';

type DatePickerCardProps = {
  startDate: Date;
  endDate: Date;
  onStartDateChange: (date: Date) => void;
  onEndDateChange: (date: Date) => void;
};

export function DatePickerCard({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
}: DatePickerCardProps) {
  const [activePicker, setActivePicker] = useState<DateField | null>(
    Platform.OS === 'ios' ? 'start' : null
  );

  const handleDateChange = (field: DateField) => (_: DateTimePickerChangeEvent, date: Date) => {
    if (Platform.OS === 'android') {
      setActivePicker(null);
    }
    if (!date) return;

    if (field === 'start') {
      onStartDateChange(date);
      if (date >= endDate) {
        onEndDateChange(new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1));
      }
    } else {
      onEndDateChange(date);
    }
  };

  const handleDismiss = () => {
    if (Platform.OS === 'android') {
      setActivePicker(null);
    }
  };

  const nights = calculateNights(startDate, endDate);

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        {/* Departure Row */}
        <View style={styles.dateRow}>
          <Text style={styles.icon}>✈️</Text>
          <View style={styles.labelCol}>
            <Text style={styles.fieldLabel}>Departure</Text>
            {Platform.OS === 'android' ? (
              <Pressable onPress={() => setActivePicker('start')}>
                <Text style={styles.dateValue}>{formatDisplayDate(startDate)}</Text>
              </Pressable>
            ) : (
              <Text style={styles.dateValue}>{formatDisplayDate(startDate)}</Text>
            )}
          </View>
        </View>

        {(Platform.OS === 'ios' || activePicker === 'start') && (
          <DateTimePicker
            value={startDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            minimumDate={new Date()}
            onValueChange={handleDateChange('start')}
            onDismiss={handleDismiss}
            style={styles.iosPicker}
          />
        )}

        <View style={styles.divider} />

        {/* Return Row */}
        <View style={styles.dateRow}>
          <Text style={styles.icon}>🏠</Text>
          <View style={styles.labelCol}>
            <Text style={styles.fieldLabel}>Return</Text>
            {Platform.OS === 'android' ? (
              <Pressable onPress={() => setActivePicker('end')}>
                <Text style={styles.dateValue}>{formatDisplayDate(endDate)}</Text>
              </Pressable>
            ) : (
              <Text style={styles.dateValue}>{formatDisplayDate(endDate)}</Text>
            )}
          </View>
        </View>

        {(Platform.OS === 'ios' || activePicker === 'end') && (
          <DateTimePicker
            value={endDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            minimumDate={new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + 1)}
            onValueChange={handleDateChange('end')}
            onDismiss={handleDismiss}
            style={styles.iosPicker}
          />
        )}
      </View>

      <View style={styles.durationBadge}>
        <Text style={styles.durationText}>{nights} night trip</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  icon: {
    fontSize: 20,
  },
  labelCol: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  dateValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0f172a',
  },
  iosPicker: {
    marginHorizontal: 8,
    marginBottom: 8,
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginHorizontal: 16,
  },
  durationBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#dbeafe',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 10,
  },
  durationText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1d4ed8',
  },
});

