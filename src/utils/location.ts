import * as Location from 'expo-location';

export type Coordinates = {
  latitude: number;
  longitude: number;
};

/**
 * Gets the device's live GPS coordinates.
 * Falls back gracefully to default coordinates if location permissions are not granted
 * or if running in a simulator/web environment without GPS.
 */
export async function getCurrentCoordinates(): Promise<Coordinates> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === 'granted') {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      return {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      };
    }
  } catch (err) {
    console.warn('[Scout Location] Could not obtain live GPS coordinates:', err);
  }

  // Graceful fallback coordinates (e.g. city center fallback)
  return {
    latitude: 35.6895,
    longitude: 139.6917,
  };
}

