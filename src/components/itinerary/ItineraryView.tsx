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

export function ItineraryView() {
  const { apiKey } = useAuth();
  const { travelData } = useTravel();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [itineraryItems, setItineraryItems] = useState<ItineraryItem[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [healingItemId, setHealingItemId] = useState<string | null>(null);
  const [healingSummary, setHealingSummary] = useState<string | null>(null);

  // Pre-load initial trip if user completed onboarding with destination & dates
  useEffect(() => {
    // If we don't have a generated trip yet but user set travel data in onboarding,
    // we can either leave the form pre-filled or offer quick generation.
  }, [travelData]);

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
          initialStartDate={travelData?.startDate}
          initialEndDate={travelData?.endDate}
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

