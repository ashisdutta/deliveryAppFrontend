import * as Location from "expo-location";

/**
 * Fetches device coordinates with a bounded timeout and falls back to
 * last known position so UI never hangs indefinitely on slow/unavailable GPS.
 */
export async function getLocationWithTimeout(
  timeoutMs = 4000
): Promise<Location.LocationObject | null> {
  try {
    const position = await Promise.race<Location.LocationObject | null>([
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }).catch(() => null),
      new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), timeoutMs)
      ),
    ]);

    if (position) {
      return position;
    }

    return await Location.getLastKnownPositionAsync().catch(() => null);
  } catch {
    return null;
  }
}

