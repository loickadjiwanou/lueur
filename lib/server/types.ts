/**
 * Code SERVEUR uniquement — contrat commun aux adaptateurs de fournisseurs.
 */
import type { Messages } from '@/lib/i18n';
import type { ModelId } from '@/lib/models';
import { getProvider, type ProviderId } from '@/lib/providers';
import type { WireMessage } from '@/lib/types';

/**
 * Raison d'arrêt normalisée entre fournisseurs. Le client ne s'appuie que sur
 * `refusal` ; les autres valeurs sont informatives.
 */
export type StopReason = 'end_turn' | 'max_tokens' | 'refusal' | (string & {});

export type ProviderStreamEvent =
  | { type: 'text'; text: string }
  | { type: 'done'; stopReason: StopReason | null };

export interface ChatParams {
  model: ModelId;
  system: string;
  messages: WireMessage[];
  /** Interrompt l'appel amont (bouton Stop côté app). */
  signal: AbortSignal;
}

export interface CompleteParams {
  model: ModelId;
  system: string;
  prompt: string;
  maxTokens: number;
}

export interface CompleteResult {
  text: string;
  refused: boolean;
}

export interface ProviderAdapter {
  /** Réponse en streaming : des évènements `text`, puis un unique `done`. */
  streamChat(params: ChatParams): AsyncGenerator<ProviderStreamEvent>;
  /** Réponse courte, non streamée (titres). */
  complete(params: CompleteParams): Promise<CompleteResult>;
  /** Message d'erreur lisible pour l'utilisateur (dans sa langue), sans détail sensible. */
  describeError(err: unknown, t: Messages): { message: string; status: number };
}

/**
 * Clé API absente côté serveur. Le message (technique) va dans les logs ;
 * l'app reçoit `t.server.missingKey`, clair et traduit.
 */
export class MissingApiKeyError extends Error {
  readonly provider: ProviderId;
  constructor(provider: ProviderId) {
    super(`${getProvider(provider).envVar} est absente des variables d'environnement du serveur.`);
    this.provider = provider;
  }
}
