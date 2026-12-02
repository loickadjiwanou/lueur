import type { ProviderId } from './providers';

/**
 * Modèles proposés dans l'app, regroupés par fournisseur. Partagé entre le
 * client (sélecteur) et les routes API (liste blanche) : aucune donnée sensible.
 * Le premier modèle de chaque fournisseur est son modèle par défaut.
 * Les descriptions traduites sont dans `lib/i18n` (`t.models`).
 */
export const MODELS = [
  {
    id: 'claude-sonnet-5-5',
    provider: 'anthropic',
    label: 'Sonnet 5.5',
    icon: 'sparkles',
  },
  {
    id: 'claude-haiku-5-5',
    provider: 'anthropic',
    label: 'Haiku 5.5',
    icon: 'flash',
  },
  {
    id: 'gpt-6.2-sol',
    provider: 'openai',
    label: 'GPT-6.2 Sol',
    icon: 'sparkles',
  },
  {
    id: 'gpt-6-luna',
    provider: 'openai',
    label: 'GPT-6 Luna',
    icon: 'flash',
  },
  {
    id: 'deepseek-v4-pro',
    provider: 'deepseek',
    label: 'DeepSeek V4 Pro',
    icon: 'sparkles',
  },
  {
    id: 'deepseek-flash',
    provider: 'deepseek',
    label: 'DeepSeek Flash',
    icon: 'flash',
  },
] as const satisfies readonly {
  id: string;
  provider: ProviderId;
  label: string;
  icon: 'sparkles' | 'flash';
}[];

export type ModelId = (typeof MODELS)[number]['id'];
export type ModelInfo = (typeof MODELS)[number];

export const DEFAULT_MODEL: ModelId = 'claude-sonnet-5-5';

/** Modèle rapide utilisé pour générer les titres, par fournisseur. */
export const TITLE_MODELS: Record<ProviderId, ModelId> = {
  anthropic: 'claude-haiku-5-5',
  openai: 'gpt-6-luna',
  deepseek: 'deepseek-flash',
};

export function isModelId(value: unknown): value is ModelId {
  return MODELS.some((m) => m.id === value);
}

export function getModel(id: ModelId): ModelInfo {
  return MODELS.find((m) => m.id === id) ?? MODELS[0];
}

export function modelsFor(provider: ProviderId): ModelInfo[] {
  return MODELS.filter((m) => m.provider === provider);
}

export function defaultModelFor(provider: ProviderId): ModelId {
  return modelsFor(provider)[0]?.id ?? DEFAULT_MODEL;
}

/** `model` s'il appartient à `provider`, sinon le modèle par défaut de ce fournisseur. */
export function resolveModel(model: ModelId, provider: ProviderId): ModelId {
  return getModel(model).provider === provider ? model : defaultModelFor(provider);
}
