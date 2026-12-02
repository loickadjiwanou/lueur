import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLocales } from 'expo-localization';
import { AppState } from 'react-native';

import * as db from '@/lib/db';
import { isLanguagePreference, resolveLocale, type LanguagePreference, type Locale } from '@/lib/i18n';
import {
  DEFAULT_PROVIDER,
  isProviderId,
  PROVIDERS,
  type ProviderAvailability,
  type ProviderId,
} from '@/lib/providers';
import { fetchProviders } from '@/lib/stream';

const KEYS = { provider: 'provider', theme: 'theme', language: 'language' } as const;

export type AvailabilityStatus = 'loading' | 'ready' | 'error';

/** Thème choisi : `system` suit le réglage de l'appareil. */
export type ThemePreference = 'system' | 'light' | 'dark';

function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

interface SettingsContextValue {
  /** Réglages lus sur l'appareil (évite d'afficher un mauvais thème au démarrage). */
  loaded: boolean;
  themePreference: ThemePreference;
  setThemePreference: (value: ThemePreference) => void;
  languagePreference: LanguagePreference;
  setLanguagePreference: (value: LanguagePreference) => void;
  /** Langue effective de l'app : la préférence, ou celle de l'appareil (`system`). */
  locale: Locale;
  /**
   * IA réellement utilisée : la préférence de l'utilisateur, ou à défaut la
   * première IA disponible si la clé de la préférence a disparu du serveur.
   */
  provider: ProviderId;
  /** IA choisie par l'utilisateur (enregistrée sur l'appareil). */
  preferredProvider: ProviderId;
  /** Clés présentes côté serveur ; `null` tant que la vérification n'a pas abouti. */
  availability: ProviderAvailability | null;
  availabilityStatus: AvailabilityStatus;
  availabilityError: string | null;
  /** Une IA n'est sélectionnable que si sa clé est confirmée côté serveur. */
  isAvailable: (id: ProviderId) => boolean;
  /** Renvoie `false` (sans rien changer) si l'IA n'est pas disponible. */
  setProvider: (id: ProviderId) => boolean;
  refreshAvailability: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function effectiveProvider(preferred: ProviderId, availability: ProviderAvailability | null): ProviderId {
  // Disponibilité inconnue (serveur injoignable) : on garde la préférence, la
  // route API renverra une erreur claire si besoin.
  if (!availability || availability[preferred]) return preferred;
  return PROVIDERS.find((p) => availability[p.id])?.id ?? preferred;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [preferredProvider, setPreferredProvider] = useState<ProviderId>(DEFAULT_PROVIDER);
  const [themePreference, setThemeState] = useState<ThemePreference>('system');
  const [languagePreference, setLanguageState] = useState<LanguagePreference>('system');
  const [availability, setAvailability] = useState<ProviderAvailability | null>(null);
  const [availabilityStatus, setAvailabilityStatus] = useState<AvailabilityStatus>('loading');
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  // Se met à jour si l'utilisateur change la langue de l'appareil.
  const [deviceLocale] = useLocales();
  const locale =
    languagePreference === 'system' ? resolveLocale(deviceLocale?.languageTag) : languagePreference;
  const localeRef = useRef(locale);
  localeRef.current = locale;

  useEffect(() => {
    Promise.all([db.getSetting(KEYS.provider), db.getSetting(KEYS.theme), db.getSetting(KEYS.language)])
      .then(([provider, theme, language]) => {
        if (isProviderId(provider)) setPreferredProvider(provider);
        if (isThemePreference(theme)) setThemeState(theme);
        if (isLanguagePreference(language)) setLanguageState(language);
      })
      .catch((err: unknown) => console.warn('[db] réglages illisibles', err))
      .finally(() => setLoaded(true));
  }, []);

  const persist = useCallback((key: string, value: string) => {
    db.setSetting(key, value).catch((err: unknown) => console.warn('[db]', err));
  }, []);

  const setThemePreference = useCallback(
    (value: ThemePreference) => {
      setThemeState(value);
      persist(KEYS.theme, value);
    },
    [persist],
  );

  const setLanguagePreference = useCallback(
    (value: LanguagePreference) => {
      setLanguageState(value);
      persist(KEYS.language, value);
    },
    [persist],
  );

  const refreshAvailability = useCallback(() => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setAvailabilityStatus('loading');
    fetchProviders(localeRef.current, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setAvailability(result);
        setAvailabilityError(null);
        setAvailabilityStatus('ready');
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        // On conserve la dernière disponibilité connue : une coupure réseau
        // passagère ne doit pas bloquer le choix de l'IA.
        setAvailabilityError(err instanceof Error ? err.message : 'Serveur injoignable.');
        setAvailabilityStatus('error');
      });
  }, []);

  // Vérification au démarrage, puis à chaque retour au premier plan (une clé
  // a pu être ajoutée dans .env et le serveur relancé entre-temps).
  useEffect(() => {
    refreshAvailability();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshAvailability();
    });
    return () => {
      sub.remove();
      requestRef.current?.abort();
    };
  }, [refreshAvailability]);

  const isAvailable = useCallback((id: ProviderId) => availability?.[id] === true, [availability]);

  const setProvider = useCallback(
    (id: ProviderId) => {
      if (!isAvailable(id)) return false;
      setPreferredProvider(id);
      persist(KEYS.provider, id);
      return true;
    },
    [isAvailable, persist],
  );

  const value = useMemo<SettingsContextValue>(
    () => ({
      loaded,
      themePreference,
      setThemePreference,
      languagePreference,
      setLanguagePreference,
      locale,
      provider: effectiveProvider(preferredProvider, availability),
      preferredProvider,
      availability,
      availabilityStatus,
      availabilityError,
      isAvailable,
      setProvider,
      refreshAvailability,
    }),
    [
      loaded,
      themePreference,
      setThemePreference,
      languagePreference,
      setLanguagePreference,
      locale,
      preferredProvider,
      availability,
      availabilityStatus,
      availabilityError,
      isAvailable,
      setProvider,
      refreshAvailability,
    ],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings doit être utilisé dans <SettingsProvider>.');
  return ctx;
}
