/**
 * Code SERVEUR uniquement — lecture des clés API depuis l'environnement (`.env`).
 * Accès statiques à `process.env` : certains hébergeurs ne gèrent pas les clés dynamiques.
 */
import type { ProviderId } from '@/lib/providers';

const READERS: Record<ProviderId, () => string | undefined> = {
  anthropic: () => process.env.ANTHROPIC_API_KEY,
  openai: () => process.env.OPENAI_API_KEY,
  deepseek: () => process.env.DEEPSEEK_API_KEY,
};

/** Clé API du fournisseur, ou `null` si elle est absente ou vide. */
export function readApiKey(provider: ProviderId): string | null {
  return READERS[provider]()?.trim() || null;
}
