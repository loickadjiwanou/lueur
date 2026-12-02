import { en } from './en';
import { fr, type Messages } from './fr';

export type { Messages } from './fr';

export const LOCALES = ['fr', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

/** Langue choisie dans les réglages : `system` suit la langue de l'appareil. */
export type LanguagePreference = 'system' | Locale;

/** Nom de chaque langue dans sa propre langue (affiché tel quel dans les réglages). */
export const LOCALE_NAMES: Record<Locale, string> = { fr: 'Français', en: 'English' };

const MESSAGES: Record<Locale, Messages> = { fr, en };

export function isLocale(value: unknown): value is Locale {
  return LOCALES.some((l) => l === value);
}

export function isLanguagePreference(value: unknown): value is LanguagePreference {
  return value === 'system' || isLocale(value);
}

/** Langue de l'app pour une balise BCP 47 (`fr-CA` → `fr`) ; anglais par défaut. */
export function resolveLocale(tag: string | null | undefined): Locale {
  const code = tag?.trim().toLowerCase().split(/[-_]/)[0];
  return isLocale(code) ? code : 'en';
}

export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale];
}

/** Locale `Intl` pour formater dates et heures. */
export function intlLocale(locale: Locale): string {
  return locale === 'fr' ? 'fr-FR' : 'en-US';
}
