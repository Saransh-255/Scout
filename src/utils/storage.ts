import { ItineraryItem, Trip } from '@/types/itinerary';
import { TravelData } from '@/types/travel';

export type { TravelData };

export type SavedItineraryData = {
  trip: Trip;
  itineraryItems: ItineraryItem[];
  healingSummary?: string | null;
  savedAt?: string;
};

// ── Keys ──────────────────────────────────────────────────────────────────────

const API_KEY_STORAGE_KEY = 'scout_gemini_api_key';
const TRAVEL_DATA_STORAGE_KEY = 'scout_travel_data';
const ITINERARY_DATA_STORAGE_KEY = 'scout_active_itinerary_data';

// ── In-Memory Store for Testing / Environments without Native Storage ─────────

const memoryStore = new Map<string, string>();

function getPlatformOS(): string {
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    return 'web';
  }
  if (typeof process !== 'undefined' && process.release?.name === 'node') {
    return 'node';
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const rn = require('react-native');
    return rn?.Platform?.OS || 'native';
  } catch {
    return 'unknown';
  }
}

async function getSecureStore() {
  if (getPlatformOS() === 'node' || getPlatformOS() === 'web') {
    return null;
  }
  try {
    return await import('expo-secure-store');
  } catch {
    return null;
  }
}

async function getAsyncStorage() {
  if (getPlatformOS() === 'node' || getPlatformOS() === 'web') {
    return null;
  }
  try {
    const mod = await import('@react-native-async-storage/async-storage');
    return mod.default || mod;
  } catch {
    return null;
  }
}

// ── Low-level Secure Storage Helpers (for API keys / credentials) ──────────────

async function secureGet(key: string): Promise<string | null> {
  const os = getPlatformOS();
  if (os === 'web') {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : memoryStore.get(key) || null;
  }
  if (os === 'node') {
    return memoryStore.get(key) || null;
  }
  const store = await getSecureStore();
  if (store) {
    return store.getItemAsync(key);
  }
  return memoryStore.get(key) || null;
}

async function secureSet(key: string, value: string): Promise<void> {
  const os = getPlatformOS();
  if (os === 'web') {
    if (typeof window !== 'undefined') window.localStorage.setItem(key, value);
    else memoryStore.set(key, value);
    return;
  }
  if (os === 'node') {
    memoryStore.set(key, value);
    return;
  }
  const store = await getSecureStore();
  if (store) {
    await store.setItemAsync(key, value);
  } else {
    memoryStore.set(key, value);
  }
}

async function secureDelete(key: string): Promise<void> {
  const os = getPlatformOS();
  if (os === 'web') {
    if (typeof window !== 'undefined') window.localStorage.removeItem(key);
    else memoryStore.delete(key);
    return;
  }
  if (os === 'node') {
    memoryStore.delete(key);
    return;
  }
  const store = await getSecureStore();
  if (store) {
    await store.deleteItemAsync(key);
  } else {
    memoryStore.delete(key);
  }
}

// ── Low-level General Storage Helpers (AsyncStorage for arbitrary JSON payloads) ─

async function getGeneralItem(key: string): Promise<string | null> {
  const os = getPlatformOS();
  if (os === 'web') {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : memoryStore.get(key) || null;
  }
  if (os === 'node') {
    return memoryStore.get(key) || null;
  }
  try {
    const storage = await getAsyncStorage();
    if (storage) {
      return await storage.getItem(key);
    }
    return memoryStore.get(key) || null;
  } catch (err) {
    console.warn(`[Storage] Failed to read ${key}:`, err);
    return memoryStore.get(key) || null;
  }
}

async function setGeneralItem(key: string, value: string): Promise<void> {
  const os = getPlatformOS();
  if (os === 'web') {
    if (typeof window !== 'undefined') window.localStorage.setItem(key, value);
    else memoryStore.set(key, value);
    return;
  }
  if (os === 'node') {
    memoryStore.set(key, value);
    return;
  }
  try {
    const storage = await getAsyncStorage();
    if (storage) {
      await storage.setItem(key, value);
    } else {
      memoryStore.set(key, value);
    }
  } catch (err) {
    console.warn(`[Storage] Failed to save ${key}:`, err);
    memoryStore.set(key, value);
  }
}

async function deleteGeneralItem(key: string): Promise<void> {
  const os = getPlatformOS();
  if (os === 'web') {
    if (typeof window !== 'undefined') window.localStorage.removeItem(key);
    else memoryStore.delete(key);
    return;
  }
  if (os === 'node') {
    memoryStore.delete(key);
    return;
  }
  try {
    const storage = await getAsyncStorage();
    if (storage) {
      await storage.removeItem(key);
    } else {
      memoryStore.delete(key);
    }
  } catch (err) {
    console.warn(`[Storage] Failed to delete ${key}:`, err);
    memoryStore.delete(key);
  }
}

// ── API Key Operations (Local Storage / Secure Store) ─────────────────────────

/**
 * Stores the Gemini API key in local storage / secure storage on the device.
 * Uses iOS Keychain / Android Keystore, with localStorage on web and AsyncStorage fallback.
 */
export async function saveSecureApiKey(key: string): Promise<void> {
  const trimmed = key.trim();
  try {
    await secureSet(API_KEY_STORAGE_KEY, trimmed);
  } catch (err) {
    console.warn('[Storage] secureSet failed for API key:', err);
  }
  try {
    await setGeneralItem(API_KEY_STORAGE_KEY, trimmed);
  } catch (err) {
    console.warn('[Storage] setGeneralItem failed for API key:', err);
  }
}

/**
 * Retrieves the stored Gemini API key from local storage, or null if not found.
 * Checks secure storage first, followed by general local storage.
 */
export async function getSecureApiKey(): Promise<string | null> {
  try {
    const secureVal = await secureGet(API_KEY_STORAGE_KEY);
    if (secureVal && secureVal.trim().length > 0) {
      return secureVal.trim();
    }
  } catch (err) {
    console.warn('[Storage] secureGet failed for API key:', err);
  }

  try {
    const generalVal = await getGeneralItem(API_KEY_STORAGE_KEY);
    if (generalVal && generalVal.trim().length > 0) {
      return generalVal.trim();
    }
  } catch (err) {
    console.warn('[Storage] getGeneralItem failed for API key:', err);
  }

  return null;
}

/**
 * Deletes the stored Gemini API key from all local storage mechanisms.
 */
export async function deleteSecureApiKey(): Promise<void> {
  try {
    await secureDelete(API_KEY_STORAGE_KEY);
  } catch {}
  try {
    await deleteGeneralItem(API_KEY_STORAGE_KEY);
  } catch {}
}

export const saveStoredApiKey = saveSecureApiKey;
export const getStoredApiKey = getSecureApiKey;
export const deleteStoredApiKey = deleteSecureApiKey;

// ── Travel Data Operations ────────────────────────────────────────────────────

/**
 * Persists destination and dates locally.
 */
export async function saveTravelData(data: TravelData): Promise<void> {
  const serialized = JSON.stringify(data);
  await setGeneralItem(TRAVEL_DATA_STORAGE_KEY, serialized);
  try {
    await secureSet(TRAVEL_DATA_STORAGE_KEY, serialized);
  } catch {}
}

/**
 * Retrieves the saved travel details, or null if not set.
 */
export async function getTravelData(): Promise<TravelData | null> {
  const raw = await getGeneralItem(TRAVEL_DATA_STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as TravelData;
    } catch {}
  }
  // Fallback to legacy SecureStore if not in general storage
  const secureRaw = await secureGet(TRAVEL_DATA_STORAGE_KEY);
  if (!secureRaw) return null;
  try {
    return JSON.parse(secureRaw) as TravelData;
  } catch {
    return null;
  }
}

/**
 * Deletes the saved travel details.
 */
export async function deleteTravelData(): Promise<void> {
  await deleteGeneralItem(TRAVEL_DATA_STORAGE_KEY);
  try {
    await secureDelete(TRAVEL_DATA_STORAGE_KEY);
  } catch {}
}

// ── Itinerary Data Operations ─────────────────────────────────────────────────

/**
 * Persists the entire active itinerary (Trip + ItineraryItems + Healing Summary).
 */
export async function saveItineraryData(data: SavedItineraryData): Promise<void> {
  await setGeneralItem(
    ITINERARY_DATA_STORAGE_KEY,
    JSON.stringify({
      ...data,
      savedAt: data.savedAt || new Date().toISOString(),
    })
  );
}

/**
 * Retrieves the persisted itinerary data, or null if none saved.
 */
export async function getItineraryData(): Promise<SavedItineraryData | null> {
  const raw = await getGeneralItem(ITINERARY_DATA_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SavedItineraryData;
    if (parsed && parsed.trip && Array.isArray(parsed.itineraryItems)) {
      return parsed;
    }
    return null;
  } catch (err) {
    console.warn('[Storage] Failed to parse saved itinerary data:', err);
    return null;
  }
}

/**
 * Deletes the persisted itinerary data.
 */
export async function deleteItineraryData(): Promise<void> {
  await deleteGeneralItem(ITINERARY_DATA_STORAGE_KEY);
}
