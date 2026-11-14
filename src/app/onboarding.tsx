import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandHeader } from '@/components/common/BrandHeader';
import { DatePickerCard } from '@/components/onboarding/DatePickerCard';
import { FlightTimesCard } from '@/components/itinerary/FlightTimesCard';
import { useTravel } from '@/context';
import { fetchTripAdvisorTypeAhead, TripAdvisorGeoItem } from '@/services/tripadvisorApi';
import { toISODateString } from '@/utils/date';

const TODAY = new Date();
const TOMORROW = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + 1);

export default function OnboardingScreen() {
  const { saveTravelDetails } = useTravel();
  const router = useRouter();

  const [destination, setDestination] = useState('');
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [typeAheadResults, setTypeAheadResults] = useState<TripAdvisorGeoItem[]>([]);
  const [isSearchingTypeAhead, setIsSearchingTypeAhead] = useState(false);

  const [startDate, setStartDate] = useState<Date>(TODAY);
  const [endDate, setEndDate] = useState<Date>(TOMORROW);
  const [arrivalTime, setArrivalTime] = useState<string>('14:00');
  const [departureTime, setDepartureTime] = useState<string>('11:00');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Debounced TripAdvisor TypeAhead search
  useEffect(() => {
    const trimmed = destination.trim();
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

  const handleSelectSuggestion = (item: TripAdvisorGeoItem) => {
    setDestination(item.name);
    setDocumentId(item.document_id);
    setTypeAheadResults([]);
    if (error) setError(null);
  };

  const handleContinue = async () => {
    const trimmed = destination.trim();
    if (!trimmed) {
      setError('Please enter a destination.');
      return;
    }
    if (endDate <= startDate) {
      setError('Return date must be after departure date.');
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      await saveTravelDetails({
        destination: trimmed,
        documentId: documentId || null,
        startDate: toISODateString(startDate),
        endDate: toISODateString(endDate),
        arrivalTime: arrivalTime.trim() || '14:00',
        departureTime: departureTime.trim() || '11:00',
      });
      router.replace('/');
    } catch {
      setError('Failed to save. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <BrandHeader step="Step 2 of 2" />

          <Text style={styles.heading}>Where are you headed?</Text>
          <Text style={styles.body}>
            Scout will tailor recommendations, itineraries, and tips to your trip.
          </Text>

          {/* Destination */}
          <View style={styles.labelRow}>
            <Text style={styles.label}>Destination</Text>
            {isSearchingTypeAhead ? (
              <View style={styles.searchingRow}>
                <ActivityIndicator size="small" color="#2563eb" />
                <Text style={styles.searchingText}>Searching TripAdvisor...</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.inputRow}>
            <Text style={styles.inputIcon}>📍</Text>
            <TextInput
              style={styles.textInput}
              placeholder="City, country, or region…"
              placeholderTextColor="#94a3b8"
              value={destination}
              onChangeText={(v) => {
                setDestination(v);
                setDocumentId(null);
                if (error) setError(null);
              }}
              returnKeyType="done"
              autoCapitalize="words"
            />
            {destination ? (
              <TouchableOpacity
                onPress={() => {
                  setDestination('');
                  setDocumentId(null);
                  setTypeAheadResults([]);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.clearIcon}>✕</Text>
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
                  onPress={() => handleSelectSuggestion(item)}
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

          {/* Travel Dates */}
          <Text style={[styles.label, { marginTop: 24 }]}>Travel dates</Text>
          <DatePickerCard
            startDate={startDate}
            endDate={endDate}
            onStartDateChange={setStartDate}
            onEndDateChange={setEndDate}
          />

          {/* Flight & Transit Times */}
          <FlightTimesCard
            arrivalTime={arrivalTime}
            departureTime={departureTime}
            onChangeArrivalTime={setArrivalTime}
            onChangeDepartureTime={setDepartureTime}
            disabled={isSaving}
          />

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          {/* CTA */}
          <Pressable
            style={({ pressed }) => [
              styles.button,
              (!destination.trim() || isSaving) && styles.buttonDisabled,
              pressed && styles.buttonPressed,
            ]}
            onPress={handleContinue}
            disabled={!destination.trim() || isSaving}
            accessibilityRole="button"
            accessibilityLabel="Save trip and open chat"
          >
            {isSaving ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <Text style={styles.buttonText}>Start Planning</Text>
                <Text style={styles.buttonArrow}>→</Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f1f5f9',
  },
  root: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 48,
  },
  heading: {
    fontSize: 26,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  body: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
    marginBottom: 28,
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
  searchingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  searchingText: {
    fontSize: 11,
    color: '#2563eb',
    fontWeight: '600',
  },
  clearIcon: {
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
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    paddingHorizontal: 14,
    paddingVertical: 14,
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
  errorText: {
    color: '#ef4444',
    fontSize: 13,
    marginTop: 12,
  },
  button: {
    flexDirection: 'row',
    backgroundColor: '#2563eb',
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    gap: 8,
  },
  buttonDisabled: {
    backgroundColor: '#93c5fd',
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 16,
  },
  buttonArrow: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
});
