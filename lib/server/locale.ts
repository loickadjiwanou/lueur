/**
 * Code SERVEUR uniquement — langue des messages renvoyés par les routes API.
 */
import { getMessages, resolveLocale, type Messages } from '@/lib/i18n';

/** Textes dans la langue demandée par l'app (`Accept-Language`), anglais par défaut. */
export function messagesFor(request: Request): Messages {
  const tag = request.headers.get('accept-language')?.split(',')[0]?.split(';')[0];
  return getMessages(resolveLocale(tag));
}
