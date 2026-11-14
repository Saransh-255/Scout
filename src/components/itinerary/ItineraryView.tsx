import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth, useTravel } from '@/context';
import { apiGenerateItinerary, apiHealItinerary } from '@/services/itineraryApi';
import {
  GenerateItineraryPayload,
  ItineraryItem,
  Trip,
} from '@/types/itinerary';
import { getItineraryDateTracking, parseTimeToMinutes } from '@/utils/date';
import { getCurrentCoordinates } from '@/utils/location';
import { ItineraryTimeline } from './ItineraryTimeline';
import { TripGeneratorForm } from './TripGeneratorForm';

type ItineraryViewProps = {
  onDestinationChange?: (destination: string) => void;
  onTripChange?: (trip: Trip | null) => void;
};

export function ItineraryView({ onDestinationChange, onTripChange }: ItineraryViewProps) {
  const { apiKey } = useAuth();
  const {
    travelData,
    savedItinerary,
    isItineraryLoading,
    saveActiveItinerary,
    clearActiveItinerary,
  } = useTravel();

  const [trip, setTrip] = useState<Trip | null>(savedItinerary?.trip || null);
  const [itineraryItems, setItineraryItems] = useState<ItineraryItem[]>(
    savedItinerary?.itineraryItems || []
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [healingItemId, setHealingItemId] = useState<string | null>(null);
  const [healingSummary, setHealingSummary] = useState<string | null>(
    savedItinerary?.healingSummary || null
  );

  // Synchronize with stored itinerary when loaded on startup or updated
  useEffect(() => {
    if (savedItinerary?.trip) {
      setTrip(savedItinerary.trip);
      setItineraryItems(savedItinerary.itineraryItems || []);
      setHealingSummary(savedItinerary.healingSummary || null);
      onTripChange?.(savedItinerary.trip);
      if (savedItinerary.trip.destination) {
        onDestinationChange?.(savedItinerary.trip.destination);
      }
    }
  }, [savedItinerary]);

  // Synchronize trip destination if travelData changes without active trip
  useEffect(() => {
    if (travelData?.destination && !trip && !savedItinerary?.trip) {
      onDestinationChange?.(travelData.destination);
    }
  }, [travelData?.destination]);

  const handleGenerate = async (payload: GenerateItineraryPayload) => {
    setIsGenerating(true);
    setHealingSummary(null);

    try {
      const response = await apiGenerateItinerary({
        ...payload,
        apiKey: apiKey || undefined,
      });

      setTrip(response.trip);
      setItineraryItems(response.itineraryItems || []);

      // Notify parent app of active trip & update dynamic destination
      onTripChange?.(response.trip);
      if (response.trip?.destination) {
        onDestinationChange?.(response.trip.destination);
      }

      // Persist active itinerary immediately to storage so it reloads on boot
      await saveActiveItinerary(response.trip, response.itineraryItems || [], null);
    } catch (err: any) {
      console.error('Error generating itinerary:', err);
      Alert.alert(
        'Generation Failed',
        err.message || 'Could not generate itinerary. Please try again.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCannotAttend = async (item: ItineraryItem) => {
    if (!trip) return;

    const isPastScheduled = (() => {
      const start = trip.startDate || travelData?.startDate;
      const end = trip.endDate || travelData?.endDate;
      if (start && end) {
        const tracking = getItineraryDateTracking(start, end);
        if (tracking.isPast) return true;
        if (tracking.isTripActive && tracking.activeDayNumber) {
          if (item.dayNumber < tracking.activeDayNumber) return true;
          if (item.dayNumber === tracking.activeDayNumber && item.endTime) {
            const now = new Date();
            const nowMins = now.getHours() * 60 + now.getMinutes();
            return parseTimeToMinutes(item.endTime) < nowMins;
          }
        }
      }
      return false;
    })();

    const alertTitle = isPastScheduled ? 'Could Not Attend Activity' : 'Cannot Attend Activity';
    const alertMessage = isPastScheduled
      ? `Did you miss "${item.title}"? Scout will recalculate your remaining schedule in real time from your live location.`
      : `Are you sure you cannot attend "${item.title}"? Scout will recalculate your schedule in real time from your live location.`;

    Alert.alert(
      alertTitle,
      alertMessage,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Skip & Recalculate',
          style: 'destructive',
          onPress: async () => {
            setHealingItemId(item._id);

            try {
              // 1. Get live GPS coordinates
              const coords = await getCurrentCoordinates();

              // 2. Current time
              const now = new Date();
              const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
                now.getMinutes()
              ).padStart(2, '0')}`;

              // 3. Trigger Healing endpoint
              const response = await apiHealItinerary(
                {
                  tripId: trip._id,
                  currentLocation: coords,
                  currentTime: currentTimeStr,
                  cannotAttendItemId: item._id,
                  reason: 'User marked Cannot Attend in app',
                  apiKey: apiKey || undefined,
                },
                itineraryItems,
                trip
              );

              // 4. Update timeline UI with healed schedule
              const updatedItems = response.itineraryItems || [];
              const updatedSummary = response.healingSummary || null;

              setItineraryItems(updatedItems);
              if (updatedSummary) {
                setHealingSummary(updatedSummary);
              }

              // 5. Persist the healed itinerary data to storage
              await saveActiveItinerary(trip, updatedItems, updatedSummary);
            } catch (err: any) {
              console.error('Error healing itinerary:', err);
              Alert.alert(
                'Healing Failed',
                err.message || 'Could not recalculate itinerary. Please try again.'
              );
            } finally {
              setHealingItemId(null);
            }
          },
        },
      ]
    );
  };

  const handleResetTrip = () => {
    Alert.alert(
      'New Itinerary',
      'Do you want to plan a new trip? Current itinerary will be cleared from this view.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Plan New Trip',
          onPress: async () => {
            await clearActiveItinerary();
            setTrip(null);
            setItineraryItems([]);
            setHealingSummary(null);
            onTripChange?.(null);
          },
        },
      ]
    );
  };

  if (isItineraryLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading saved itinerary...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {!trip ? (
        <TripGeneratorForm
          initialDestination={travelData?.destination || ''}
          initialDocumentId={travelData?.documentId || undefined}
          initialStartDate={travelData?.startDate}
          initialEndDate={travelData?.endDate}
          initialArrivalTime={travelData?.arrivalTime || '14:00'}
          initialDepartureTime={travelData?.departureTime || '11:00'}
          onDestinationChange={onDestinationChange}
          onGenerate={handleGenerate}
          isLoading={isGenerating}
        />
      ) : (
        <ItineraryTimeline
          trip={trip}
          items={itineraryItems}
          onCannotAttend={handleCannotAttend}
          healingItemId={healingItemId}
          healingSummary={healingSummary}
          onResetTrip={handleResetTrip}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  contentContainer: {
    padding: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 80,
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
});
