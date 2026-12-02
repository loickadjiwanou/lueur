/**
 * Code SERVEUR uniquement — importé exclusivement via `lib/server/providers.ts`
 * par les routes `app/api/*+api.ts`. Ne jamais importer ce fichier depuis un
 * composant : la clé API ne doit pas finir dans le bundle de l'app.
 */
import Anthropic from '@anthropic-ai/sdk';

import { readApiKey } from './keys';
import { MissingApiKeyError, type ProviderAdapter } from './types';

let client: Anthropic | null = null;

function getClient(): Anthropic {
  const apiKey = readApiKey('anthropic');
  if (!apiKey) throw new MissingApiKeyError('anthropic');
  if (!client) client = new Anthropic({ apiKey });
  return client;
}

/**
 * Solde de crédits insuffisant. Selon les cas, l'API renvoie le type
 * `billing_error` ou un `invalid_request_error` dont seul le message décrit la
 * cause (pas d'`error_code` dédié) : on vérifie donc les deux.
 */
function isBillingError(err: InstanceType<typeof Anthropic.APIError>): boolean {
  if (err.type === 'billing_error') return true;
  return /credit balance/i.test(err.apiMessage ?? '');
}

export const anthropicAdapter: ProviderAdapter = {
  async *streamChat({ model, system, messages, signal }) {
    const stream = getClient().beta.messages.stream(
      {
        model,
        max_tokens: 64000,
        system,
        messages,
        // Sonnet 5.5 : si les filtres de sécurité refusent la demande, l'API
        // relance automatiquement la requête sur un modèle de repli.
        ...(model === 'claude-sonnet-5-5'
          ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }
          : {}),
      },
      { signal },
    );
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        yield { type: 'text', text: event.delta.text };
      }
    }
    const final = await stream.finalMessage();
    yield { type: 'done', stopReason: final.stop_reason ?? null };
  },

  async complete({ model, system, prompt, maxTokens }) {
    const response = await getClient().messages.create({
      model,
      max_tokens: maxTokens,
      // Tâche triviale : pas besoin de réflexion, on privilégie la latence.
      thinking: { type: 'disabled' },
      system,
      messages: [{ role: 'user', content: prompt }],
    });
    const text = response.content.map((block) => (block.type === 'text' ? block.text : '')).join('');
    return { text, refused: response.stop_reason === 'refusal' };
  },

  describeError(err, t) {
    if (err instanceof Anthropic.AuthenticationError) {
      return { message: t.server.invalidKey('ANTHROPIC_API_KEY'), status: 401 };
    }
    if (err instanceof Anthropic.PermissionDeniedError) {
      return { message: t.server.forbidden, status: 403 };
    }
    if (err instanceof Anthropic.NotFoundError) {
      return { message: t.server.modelNotFound, status: 404 };
    }
    if (err instanceof Anthropic.RateLimitError) {
      return { message: t.server.rateLimited, status: 429 };
    }
    if (err instanceof Anthropic.APIError && isBillingError(err)) {
      return { message: t.server.billingAnthropic, status: 402 };
    }
    if (err instanceof Anthropic.BadRequestError) {
      return { message: t.server.badRequest(err.apiMessage ?? err.message), status: 400 };
    }
    if (err instanceof Anthropic.InternalServerError) {
      return { message: t.server.overloaded('Claude'), status: 503 };
    }
    if (err instanceof Anthropic.APIConnectionError) {
      return { message: t.server.connection('Anthropic'), status: 502 };
    }
    if (err instanceof Anthropic.APIError) {
      return { message: t.server.apiError('Anthropic', String(err.status ?? '?')), status: 502 };
    }
    return { message: t.server.unexpected, status: 500 };
  },
};
