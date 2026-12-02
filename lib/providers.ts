/** Nom de l'assistant dans toute l'interface, quelle que soit l'IA utilisée. */
export const ASSISTANT_NAME = 'Lueur';

/**
 * Fournisseurs d'IA proposés dans l'app (descriptions traduites : `lib/i18n`). Partagé entre le client (réglages,
 * libellés) et les routes API : aucune donnée sensible ici — les clés restent
 * dans `.env`, lues uniquement côté serveur.
 */
export const PROVIDERS = [
  {
    id: 'anthropic',
    /** Nom de l'IA, affiché dans les réglages. */
    name: 'Claude',
    company: 'Anthropic',
    envVar: 'ANTHROPIC_API_KEY',
    /** Couleur de la pastille dans les réglages. */
    color: '#D97757',
  },
  {
    id: 'openai',
    name: 'ChatGPT',
    company: 'OpenAI',
    envVar: 'OPENAI_API_KEY',
    color: '#10A37F',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    company: 'DeepSeek',
    envVar: 'DEEPSEEK_API_KEY',
    color: '#4D6BFE',
  },
] as const;

export type ProviderId = (typeof PROVIDERS)[number]['id'];
export type ProviderInfo = (typeof PROVIDERS)[number];

export const DEFAULT_PROVIDER: ProviderId = 'anthropic';

/** Disponibilité de chaque fournisseur (clé API présente côté serveur). */
export type ProviderAvailability = Record<ProviderId, boolean>;

export function isProviderId(value: unknown): value is ProviderId {
  return PROVIDERS.some((p) => p.id === value);
}

export function getProvider(id: ProviderId): ProviderInfo {
  return PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0];
}
