import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { DatePickerCard } from '@/components/onboarding/DatePickerCard';
import { FlightTimesCard } from '@/components/itinerary/FlightTimesCard';
import { findAdvisoryForDestination } from '@/services/advisoryApi';
import { fetchTripAdvisorTypeAhead, TripAdvisorGeoItem } from '@/services/tripadvisorApi';
import { GenerateItineraryPayload } from '@/types/itinerary';
import { toISODateString } from '@/utils/date';

type TripGeneratorFormProps = {
  initialDestination?: string;
  initialDocumentId?: string;
  initialStartDate?: string;
  initialEndDate?: string;
  initialArrivalTime?: string;
  initialDepartureTime?: string;
  onDestinationChange?: (destination: string) => void;
  onGenerate: (payload: GenerateItineraryPayload) => void;
  isLoading: boolean;
};

export function TripGeneratorForm({
  initialDestination = '',
  initialDocumentId = '',
  initialStartDate,
  initialEndDate,
  initialArrivalTime,
  initialDepartureTime,
  onDestinationChange,
  onGenerate,
  isLoading,
}: TripGeneratorFormProps) {
  const [destination, setDestination] = useState(initialDestination);
  const [documentId, setDocumentId] = useState<string | null>(initialDocumentId || null);
  const [typeAheadResults, setTypeAheadResults] = useState<TripAdvisorGeoItem[]>([]);
  const [isSearchingTypeAhead, setIsSearchingTypeAhead] = useState(false);

  const [startDate, setStartDate] = useState<Date>(
    initialStartDate ? new Date(initialStartDate) : new Date()
  );
  const [endDate, setEndDate] = useState<Date>(
    initialEndDate
      ? new Date(initialEndDate)
      : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
  );

  const [arrivalTime, setArrivalTime] = useState<string>(initialArrivalTime || '14:00');
  const [departureTime, setDepartureTime] = useState<string>(initialDepartureTime || '11:00');

  const [pacing, setPacing] = useState<'relaxed' | 'moderate' | 'intense'>('moderate');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([
    'Sightseeing',
    'Food',
  ]);
  const [error, setError] = useState<string | null>(null);

  const matchedAdvisory = useMemo(
    () => findAdvisoryForDestination(destination),
    [destination]
  );

  // Debounce TripAdvisor TypeAhead GET requests as user inputs destination
  useEffect(() => {
    const trimmed = destination.trim();
    // Do not search if query is empty/short or if destination was already selected with a documentId
    if (!trimmed || trimmed.length < 2 || documentId) {
      setTypeAheadResults([]);
      setIsSearchingTypeAhead(false);
      return;
    }

    let isCancelled = false;
    setIsSearchingTypeAhead(true);

    const timer = setTimeout(async () => {
      try {
        const results = await fetchTripAdvisorTypeAhead(trimmed);
        if (!isCancelled) {
          setTypeAheadResults(results);
        }
      } catch {
        if (!isCancelled) setTypeAheadResults([]);
      } finally {
        if (!isCancelled) setIsSearchingTypeAhead(false);
      }
    }, 320);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [destination, documentId]);

  const handleSelectTypeAhead = (item: { name: string; document_id: string }) => {
    setDestination(item.name);
    setDocumentId(item.document_id);
    setTypeAheadResults([]);
    if (error) setError(null);
    onDestinationChange?.(item.name);
  };

  const toggleInterest = (interest: string) => {
    setSelectedInterests((prev) =>
      prev.includes(interest) ? prev.filter((i) => i !== interest) : [...prev, interest]
    );
  };

  const handleFormSubmit = () => {
    const trimmed = destination.trim();
    if (!trimmed) {
      setError('Please enter a destination.');
      return;
    }
    if (endDate <= startDate) {
      setError('End date must be after start date.');
      return;
    }

    setError(null);
    onGenerate({
      destination: trimmed,
      documentId: documentId || null,
      planned_trip_dates: {
        startDate: toISODateString(startDate),
        endDate: toISODateString(endDate),
      },
      startDate: toISODateString(startDate),
      endDate: toISODateString(endDate),
      arrivalTime: arrivalTime.trim() || '14:00',
      departureTime: departureTime.trim() || '11:00',
      preferences: {
        pacing,
        interests: selectedInterests,
      },
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.formTitle}>Plan a New Itinerary</Text>
      <Text style={styles.formSubtitle}>
        Scout creates a geo-tagged, chronologically sequenced daily plan.
      </Text>

      {/* Destination Field */}
      <View style={styles.labelRow}>
        <Text style={styles.label}>Destination</Text>
        {isSearchingTypeAhead ? (
          <View style={styles.searchingIndicator}>
            <ActivityIndicator size="small" color="#2563eb" />
            <Text style={styles.searchingText}>Searching TripAdvisor...</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.inputRow}>
        <Text style={styles.inputIcon}>📍</Text>
        <TextInput
          style={styles.textInput}
          placeholder="e.g. Tokyo, Paris, New York..."
          placeholderTextColor="#94a3b8"
          value={destination}
          onChangeText={(v) => {
            setDestination(v);
            setDocumentId(null); // Reset documentId when user manually edits input
            if (error) setError(null);
            onDestinationChange?.(v);
          }}
          editable={!isLoading}
          returnKeyType="done"
        />
        {destination ? (
          <TouchableOpacity
            onPress={() => {
              setDestination('');
              setDocumentId(null);
              setTypeAheadResults([]);
              onDestinationChange?.('');
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.clearInputIcon}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* TripAdvisor Verified document_id Badge */}
      {documentId ? (
        <View style={styles.documentIdBadge}>
          <Text style={styles.documentIdCheck}>✓</Text>
          <Text style={styles.documentIdText}>
            TripAdvisor ID: <Text style={styles.documentIdValue}>{documentId}</Text>
          </Text>
          <TouchableOpacity
            onPress={() => setDocumentId(null)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Text style={styles.documentIdRemove}>✕</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* TripAdvisor TypeAhead Dropdown (allow user to pick from returned JSON values) */}
      {typeAheadResults.length > 0 && !documentId ? (
        <View style={styles.typeAheadDropdown}>
          <Text style={styles.typeAheadHeader}>TRIPADVISOR DESTINATIONS</Text>
          {typeAheadResults.slice(0, 5).map((item) => (
            <TouchableOpacity
              key={item.document_id}
              style={styles.typeAheadItem}
              onPress={() => handleSelectTypeAhead(item)}
            >
              <View style={styles.typeAheadItemLeft}>
                <Text style={styles.typeAheadItemName}>{item.name}</Text>
                {item.parent_name ? (
                  <Text style={styles.typeAheadItemParent}>{item.parent_name}</Text>
                ) : null}
              </View>
              <View style={styles.typeAheadBadge}>
                <Text style={styles.typeAheadBadgeText}>{item.document_id}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      {/* Official State Dept Travel Advisory Badge Preview */}
      {matchedAdvisory ? (
        <View style={styles.advisoryNotice}>
          <Text style={styles.advisoryNoticeIcon}>🛡️</Text>
          <Text style={styles.advisoryNoticeText}>
            Official U.S. State Dept Travel Advisory available for{' '}
            <Text style={styles.advisoryNoticeCountry}>{matchedAdvisory.country}</Text> (Rank #{matchedAdvisory.rank}). Will be retrieved and highlighted in your itinerary.
          </Text>
        </View>
      ) : null}

      {/* Date Pickers */}
      <Text style={[styles.label, { marginTop: 18 }]}>Planned Trip Dates</Text>
      <DatePickerCard
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
      />

      {/* Flight & Arrival/Departure Times */}
      <FlightTimesCard
        arrivalTime={arrivalTime}
        departureTime={departureTime}
        onChangeArrivalTime={setArrivalTime}
        onChangeDepartureTime={setDepartureTime}
        disabled={isLoading}
      />

      {/* Pacing Preferences */}
      <Text style={[styles.label, { marginTop: 18 }]}>Trip Pacing</Text>
      <View style={styles.chipsRow}>
        {(['relaxed', 'moderate', 'intense'] as const).map((p) => (
          <TouchableOpacity
            key={p}
            style={[styles.chip, pacing === p && styles.chipActive]}
            onPress={() => setPacing(p)}
            disabled={isLoading}
          >
            <Text style={[styles.chipText, pacing === p && styles.chipTextActive]}>
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Interests */}
      <Text style={[styles.label, { marginTop: 16 }]}>Interests</Text>
      <View style={styles.chipsRow}>
        {['Sightseeing', 'Food', 'Culture', 'Outdoors', 'Nightlife', 'Relaxation'].map(
          (interest) => {
            const active = selectedInterests.includes(interest);
            return (
              <TouchableOpacity
                key={interest}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => toggleInterest(interest)}
                disabled={isLoading}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {interest}
                </Text>
              </TouchableOpacity>
            );
          }
        )}
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {/* Submit Button */}
      <Pressable
        style={({ pressed }) => [
          styles.submitButton,
          (!destination.trim() || isLoading) && styles.submitButtonDisabled,
          pressed && styles.submitButtonPressed,
        ]}
        onPress={handleFormSubmit}
        disabled={!destination.trim() || isLoading}
      >
        {isLoading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color="#ffffff" size="small" />
            <Text style={styles.submitButtonText}>Scout is generating itinerary...</Text>
          </View>
        ) : (
          <Text style={styles.submitButtonText}>Generate Base Itinerary ✨</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    marginBottom: 20,
  },
  formTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  formSubtitle: {
    fontSize: 13,
    color: '#64748b',
    lineHeight: 18,
    marginBottom: 18,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  searchingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  searchingText: {
    fontSize: 11,
    color: '#2563eb',
    fontWeight: '600',
  },
  clearInputIcon: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '700',
    padding: 4,
  },
  documentIdBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 8,
    gap: 6,
  },
  documentIdCheck: {
    color: '#059669',
    fontWeight: '800',
    fontSize: 12,
  },
  documentIdText: {
    flex: 1,
    fontSize: 11,
    color: '#065f46',
  },
  documentIdValue: {
    fontWeight: '700',
    color: '#047857',
  },
  documentIdRemove: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '700',
    padding: 2,
  },
  typeAheadDropdown: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    marginTop: 6,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  typeAheadHeader: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#64748b',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  typeAheadItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  typeAheadItemLeft: {
    flex: 1,
    marginRight: 8,
  },
  typeAheadItemName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  typeAheadItemParent: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  typeAheadBadge: {
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  typeAheadBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  inputIcon: {
    fontSize: 18,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    color: '#0f172a',
    padding: 0,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  chipActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  chipText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#ffffff',
  },
  errorText: {
    color: '#ef4444',
    fontSize: 13,
    marginTop: 12,
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: '#2563eb',
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  submitButtonDisabled: {
    backgroundColor: '#93c5fd',
  },
  submitButtonPressed: {
    opacity: 0.85,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  advisoryNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 10,
    gap: 8,
  },
  advisoryNoticeIcon: {
    fontSize: 16,
  },
  advisoryNoticeText: {
    fontSize: 12,
    lineHeight: 17,
    color: '#1e40af',
    flex: 1,
    fontWeight: '500',
  },
  advisoryNoticeCountry: {
    fontWeight: '700',
    color: '#1d4ed8',
  },
});

