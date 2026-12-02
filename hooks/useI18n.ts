import { getMessages, type Locale, type Messages } from '@/lib/i18n';

import { useSettings } from './useSettings';

/** Textes traduits de l'app (`t.sidebar.newChat`…) et langue courante. */
export function useI18n(): { locale: Locale; t: Messages } {
  const { locale } = useSettings();
  return { locale, t: getMessages(locale) };
}
