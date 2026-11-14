import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AuthProvider, TravelProvider, useAuth, useTravel } from '@/context';

SplashScreen.preventAutoHideAsync();

type Screen = 'setup' | 'onboarding' | 'index' | string;

function RouteGuard({ children }: { children: React.ReactNode }) {
  const { apiKey, isLoading: isAuthLoading } = useAuth();
  const { travelData, savedItinerary, isLoading: isTravelLoading, isItineraryLoading } = useTravel();
  const segments = useSegments();
  const router = useRouter();

  const isBootstrapLoading = isAuthLoading || isTravelLoading || isItineraryLoading;

  useEffect(() => {
    if (isBootstrapLoading) return;

    SplashScreen.hideAsync().catch(() => {});

    const current = segments[0] as Screen;

    if (!apiKey) {
      if (current !== 'setup') {
        router.replace('/setup');
      }
    } else if (!travelData && !savedItinerary) {
      if (current !== 'onboarding') {
        router.replace('/onboarding');
      }
    } else {
      if (current !== 'index' && current !== undefined) {
        router.replace('/');
      }
    }
  }, [apiKey, travelData, savedItinerary, isBootstrapLoading, segments, router]);

  if (isBootstrapLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <TravelProvider>
        <RouteGuard>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="setup" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="index" options={{ headerShown: false }} />
          </Stack>
        </RouteGuard>
      </TravelProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
});
