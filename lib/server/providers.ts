/**
 * Code SERVEUR uniquement — point d'entrée des routes API vers les fournisseurs.
 * Ne jamais importer ce fichier depuis un composant.
 */
import type { Messages } from '@/lib/i18n';
import { getProvider, type ProviderAvailability, type ProviderId } from '@/lib/providers';

import { anthropicAdapter } from './anthropic';
import { readApiKey } from './keys';
import { deepseekAdapter, openaiAdapter } from './openai-compatible';
import { MissingApiKeyError, type ProviderAdapter } from './types';

export { MissingApiKeyError } from './types';

const ADAPTERS: Record<ProviderId, ProviderAdapter> = {
  anthropic: anthropicAdapter,
  openai: openaiAdapter,
  deepseek: deepseekAdapter,
};

export function isProviderConfigured(provider: ProviderId): boolean {
  return readApiKey(provider) !== null;
}

/** Indique, pour chaque fournisseur, si sa clé API est renseignée (jamais la clé elle-même). */
export function getAvailability(): ProviderAvailability {
  return {
    anthropic: isProviderConfigured('anthropic'),
    openai: isProviderConfigured('openai'),
    deepseek: isProviderConfigured('deepseek'),
  };
}

export function getAdapter(provider: ProviderId): ProviderAdapter {
  return ADAPTERS[provider];
}

export function describeProviderError(
  provider: ProviderId,
  err: unknown,
  t: Messages,
): { message: string; status: number } {
  if (err instanceof MissingApiKeyError) {
    console.warn(`[providers] ${err.message}`);
    return { message: t.server.missingKey(getProvider(provider).name), status: 503 };
  }
  return ADAPTERS[provider].describeError(err, t);
}
