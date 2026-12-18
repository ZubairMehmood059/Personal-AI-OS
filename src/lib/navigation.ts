import { router, type Href } from 'expo-router';

/**
 * Safely navigate back. Falls back when there is no navigation history
 * (direct entry / deep link / refreshed web route) to avoid GO_BACK warnings.
 */
export function safeBack(fallback: Href = '/(tabs)') {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace(fallback);
}
