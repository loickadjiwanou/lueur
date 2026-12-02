import type { ModelId } from './models';
import type { ProviderAvailability } from './providers';

export type Role = 'user' | 'assistant';

export type MessageStatus = 'done' | 'stopped';

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: Role;
  content: string;
  createdAt: number;
  status: MessageStatus;
  /** Modèle ayant produit la réponse (assistant uniquement ; `null` si inconnu). */
  model: ModelId | null;
}

export interface Conversation {
  id: string;
  title: string;
  model: ModelId;
  createdAt: number;
  updatedAt: number;
}

/** Message tel qu'envoyé à la route `/api/chat`. */
export interface WireMessage {
  role: Role;
  content: string;
}

export interface ChatRequestBody {
  model: ModelId;
  messages: WireMessage[];
}

export interface TitleRequestBody {
  /** Modèle de la conversation : détermine le fournisseur qui génère le titre. */
  model: ModelId;
  user: string;
  assistant: string;
}

/** Réponse de `GET /api/providers`. */
export interface ProvidersResponse {
  providers: ProviderAvailability;
}

/** Évènements SSE renvoyés par `/api/chat` (une ligne `data:` JSON chacun). */
export type StreamEvent =
  | { type: 'text'; text: string }
  | { type: 'done'; stopReason: string | null }
  | { type: 'error'; message: string };
