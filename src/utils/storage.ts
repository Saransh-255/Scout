import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { TravelData } from '@/types/travel';

export type { TravelData };

// ── Keys ──────────────────────────────────────────────────────────────────────

const API_KEY_STORAGE_KEY = 'scout_gemini_api_key';
const TRAVEL_DATA_STORAGE_KEY = 'scout_travel_data';

// ── Low-level Storage Helpers ─────────────────────────────────────────────────

async function secureGet(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  }
  return SecureStore.getItemAsync(key);
}

async function secureSet(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function secureDelete(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

// ── API Key Operations ────────────────────────────────────────────────────────

/**
 * Securely stores the API key on the device.
 * Uses iOS Keychain / Android Keystore, with fallback to localStorage on web.
 */
export async function saveSecureApiKey(key: string): Promise<void> {
  await secureSet(API_KEY_STORAGE_KEY, key.trim());
}

/**
 * Retrieves the stored API key, or null if not found.
 */
export async function getSecureApiKey(): Promise<string | null> {
  return secureGet(API_KEY_STORAGE_KEY);
}

/**
 * Deletes the stored API key.
 */
export async function deleteSecureApiKey(): Promise<void> {
  await secureDelete(API_KEY_STORAGE_KEY);
}

// ── Travel Data Operations ────────────────────────────────────────────────────

/**
 * Persists destination and dates locally in SecureStore.
 */
export async function saveTravelData(data: TravelData): Promise<void> {
  await secureSet(TRAVEL_DATA_STORAGE_KEY, JSON.stringify(data));
}

/**
 * Retrieves the saved travel details, or null if not set.
 */
export async function getTravelData(): Promise<TravelData | null> {
  const raw = await secureGet(TRAVEL_DATA_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as TravelData;
  } catch {
    return null;
  }
}

/**
 * Deletes the saved travel details.
 */
export async function deleteTravelData(): Promise<void> {
  await secureDelete(TRAVEL_DATA_STORAGE_KEY);
}
