import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useAuth, useTravel } from '@/context';
import { apiGenerateItinerary, apiHealItinerary } from '@/services/itineraryApi';
import {
  GenerateItineraryPayload,
  ItineraryItem,
  Trip,
} from '@/types/itinerary';
import { getCurrentCoordinates } from '@/utils/location';
import { ItineraryTimeline } from './ItineraryTimeline';
import { TripGeneratorForm } from './TripGeneratorForm';

type ItineraryViewProps = {
  onDestinationChange?: (destination: string) => void;
  onTripChange?: (trip: Trip | null) => void;
};

export function ItineraryView({ onDestinationChange, onTripChange }: ItineraryViewProps) {
  const { apiKey } = useAuth();
  const { travelData, saveTravelDetails } = useTravel();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [itineraryItems, setItineraryItems] = useState<ItineraryItem[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [healingItemId, setHealingItemId] = useState<string | null>(null);
  const [healingSummary, setHealingSummary] = useState<string | null>(null);

  // Synchronize trip destination if travelData changes
  useEffect(() => {
    if (travelData?.destination && !trip) {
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

      const sDate =
        payload.planned_trip_dates?.startDate ||
        payload.startDate ||
        new Date().toISOString().split('T')[0];
      const eDate =
        payload.planned_trip_dates?.endDate ||
        payload.endDate ||
        new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      // Persist in TravelContext so all components stay reactive
      await saveTravelDetails({
        destination: response.trip?.destination || payload.destination,
        startDate: sDate,
        endDate: eDate,
        pacing: (payload.preferences?.pacing as 'relaxed' | 'moderate' | 'intense') || 'moderate',
        documentId: response.trip?.documentId || payload.documentId || null,
      });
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

    Alert.alert(
      'Cannot Attend Activity',
      `Are you sure you cannot attend "${item.title}"? Scout will recalculate your schedule in real time from your live location.`,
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
              setItineraryItems(response.itineraryItems || []);
              if (response.healingSummary) {
                setHealingSummary(response.healingSummary);
              }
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
          onPress: () => {
            setTrip(null);
            setItineraryItems([]);
            setHealingSummary(null);
            onTripChange?.(null);
          },
        },
      ]
    );
  };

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
});
