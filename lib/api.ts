import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * URL absolue d'une route API.
 * - `EXPO_PUBLIC_API_URL` si défini (build de production, serveur déployé) ;
 * - sur le web, une URL relative suffit ;
 * - en développement natif, le serveur Metro (`npx expo start`) sert aussi les
 *   routes API : on réutilise son hôte (IP du LAN ou localhost).
 */
export function apiUrl(path: string): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit) return `${explicit.replace(/\/+$/, '')}${path}`;
  if (Platform.OS === 'web') return path;
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) return `http://${hostUri}${path}`;
  return `http://localhost:8081${path}`;
}
