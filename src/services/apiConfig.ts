/**
 * Shared API configuration and backend URL resolution across frontend services.
 * Follows DRY and KISS principles.
 */

export const DEFAULT_BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3001';

/**
 * Resolves localhost to 10.0.2.2 when running in Android emulators.
 */
export function resolveBackendUrl(url: string = DEFAULT_BACKEND_URL): string {
  const isAndroid =
    process.env.EXPO_OS === 'android' ||
    (typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent));

  if (isAndroid && (url.includes('localhost') || url.includes('127.0.0.1'))) {
    return url.replace('localhost', '10.0.2.2').replace('127.0.0.1', '10.0.2.2');
  }
  return url;
}

