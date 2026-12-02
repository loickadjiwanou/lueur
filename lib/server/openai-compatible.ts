/**
 * Code SERVEUR uniquement — adaptateurs ChatGPT (OpenAI) et DeepSeek.
 * DeepSeek expose une API compatible avec Chat Completions d'OpenAI : le même
 * SDK sert aux deux, seule la configuration change.
 */
import OpenAI from 'openai';
import type {
  ChatCompletionCreateParamsNonStreaming,
  ChatCompletionCreateParamsStreaming,
  ChatCompletionMessageParam,
} from 'openai/resources/chat/completions';

import { getProvider, type ProviderId } from '@/lib/providers';

import { readApiKey } from './keys';
import { MissingApiKeyError, type ProviderAdapter, type StopReason } from './types';

interface CompatibleConfig {
  provider: Extract<ProviderId, 'openai' | 'deepseek'>;
  baseURL?: string;
  /** OpenAI recommande `developer` pour ses modèles à raisonnement ; DeepSeek attend `system`. */
  systemRole: 'developer' | 'system';
  /** Nom du paramètre de longueur maximale accepté par l'API. */
  maxTokensParam: 'max_completion_tokens' | 'max_tokens';
  /** Paramètres ajoutés aux requêtes de titre (désactivent la réflexion pour la latence). */
  completeExtras: Record<string, unknown>;
}

/** Aligne `finish_reason` sur les raisons d'arrêt utilisées par l'app. */
function normalizeFinish(finish: string | null, refused: boolean): StopReason | null {
  if (refused || finish === 'content_filter') return 'refusal';
  if (finish === 'length') return 'max_tokens';
  if (finish === 'stop') return 'end_turn';
  return finish;
}

function createAdapter(config: CompatibleConfig): ProviderAdapter {
  const { name, company, envVar } = getProvider(config.provider);
  let client: OpenAI | null = null;

  const getClient = (): OpenAI => {
    const apiKey = readApiKey(config.provider);
    if (!apiKey) throw new MissingApiKeyError(config.provider);
    if (!client) client = new OpenAI({ apiKey, baseURL: config.baseURL });
    return client;
  };

  const withSystem = (
    system: string,
    messages: ChatCompletionMessageParam[],
  ): ChatCompletionMessageParam[] => [{ role: config.systemRole, content: system }, ...messages];

  return {
    async *streamChat({ model, system, messages, signal }) {
      const body: ChatCompletionCreateParamsStreaming = {
        model,
        stream: true,
        messages: withSystem(system, messages),
      };
      const stream = await getClient().chat.completions.create(body, { signal });

      let finish: string | null = null;
      let refused = false;
      for await (const chunk of stream) {
        const choice = chunk.choices[0];
        if (!choice) continue;
        // DeepSeek transmet aussi `reasoning_content` (sa réflexion) : on ne
        // l'affiche pas, l'app montre « … réfléchit » en attendant le texte.
        const { content, refusal } = choice.delta;
        if (content) yield { type: 'text', text: content };
        if (refusal) {
          // Refus explicite d'OpenAI : son message est destiné à l'utilisateur.
          refused = true;
          yield { type: 'text', text: refusal };
        }
        if (choice.finish_reason) finish = choice.finish_reason;
      }
      yield { type: 'done', stopReason: normalizeFinish(finish, refused) };
    },

    async complete({ model, system, prompt, maxTokens }) {
      const body: ChatCompletionCreateParamsNonStreaming = {
        model,
        messages: withSystem(system, [{ role: 'user', content: prompt }]),
      };
      // Paramètres propres au fournisseur, absents des types du SDK OpenAI.
      Object.assign(body, { [config.maxTokensParam]: maxTokens }, config.completeExtras);
      const response = await getClient().chat.completions.create(body);
      const choice = response.choices[0];
      return {
        text: choice?.message.content ?? '',
        refused: Boolean(choice?.message.refusal) || choice?.finish_reason === 'content_filter',
      };
    },

    describeError(err, t) {
      if (err instanceof OpenAI.AuthenticationError) {
        return { message: t.server.invalidKey(envVar), status: 401 };
      }
      if (err instanceof OpenAI.PermissionDeniedError) {
        return { message: t.server.forbidden, status: 403 };
      }
      if (err instanceof OpenAI.NotFoundError) {
        return { message: t.server.modelNotFound, status: 404 };
      }
      // Solde épuisé : 429 `insufficient_quota` chez OpenAI, 402 chez DeepSeek.
      if (err instanceof OpenAI.APIError && (err.status === 402 || err.code === 'insufficient_quota')) {
        return { message: t.server.billing(company), status: 402 };
      }
      if (err instanceof OpenAI.RateLimitError) {
        return { message: t.server.rateLimited, status: 429 };
      }
      if (err instanceof OpenAI.BadRequestError) {
        return { message: t.server.badRequest(err.message), status: 400 };
      }
      if (err instanceof OpenAI.InternalServerError) {
        return { message: t.server.overloaded(name), status: 503 };
      }
      if (err instanceof OpenAI.APIConnectionError) {
        return { message: t.server.connection(company), status: 502 };
      }
      if (err instanceof OpenAI.APIError) {
        return { message: t.server.apiError(company, String(err.status ?? '?')), status: 502 };
      }
      return { message: t.server.unexpected, status: 500 };
    },
  };
}

export const openaiAdapter = createAdapter({
  provider: 'openai',
  systemRole: 'developer',
  maxTokensParam: 'max_completion_tokens',
  completeExtras: { reasoning_effort: 'none' },
});

export const deepseekAdapter = createAdapter({
  provider: 'deepseek',
  baseURL: 'https://api.deepseek.com',
  systemRole: 'system',
  maxTokensParam: 'max_tokens',
  completeExtras: { thinking: { type: 'disabled' } },
});
