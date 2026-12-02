import { getModel, isModelId, type ModelId } from '@/lib/models';
import { ASSISTANT_NAME, getProvider, type ProviderId } from '@/lib/providers';
import { messagesFor } from '@/lib/server/locale';
import { describeProviderError, getAdapter, isProviderConfigured, MissingApiKeyError } from '@/lib/server/providers';
import type { StreamEvent, WireMessage } from '@/lib/types';

function systemPrompt(provider: ProviderId): string {
  const { name, company } = getProvider(provider);
  return `Tu es ${ASSISTANT_NAME}, l'assistant IA de l'application mobile ${ASSISTANT_NAME}. Présente-toi toujours sous ce nom. Si l'on te demande quel modèle te fait fonctionner, tu peux répondre que tu t'appuies sur ${name} (${company}).
Réponds dans la langue de l'utilisateur, avec un ton chaleureux et précis.
Tes réponses sont lues sur un écran de téléphone : va à l'essentiel, et utilise le Markdown (titres courts, listes, gras) quand cela facilite la lecture.
Pour le code, utilise toujours des blocs \`\`\` en précisant le langage.`;
}

const MAX_MESSAGES = 200;
const MAX_CHARS = 200_000;

function parseBody(body: unknown): { model: ModelId; messages: WireMessage[] } | null {
  if (typeof body !== 'object' || body === null) return null;
  const { model, messages } = body as { model?: unknown; messages?: unknown };
  if (!isModelId(model) || !Array.isArray(messages)) return null;
  if (messages.length === 0 || messages.length > MAX_MESSAGES) return null;

  let total = 0;
  const parsed: WireMessage[] = [];
  for (const m of messages as unknown[]) {
    if (typeof m !== 'object' || m === null) return null;
    const { role, content } = m as { role?: unknown; content?: unknown };
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') return null;
    if (!content.trim()) continue;
    total += content.length;
    parsed.push({ role, content });
  }
  if (total > MAX_CHARS || parsed.at(-1)?.role !== 'user') return null;
  return { model, messages: parsed };
}

/**
 * POST /api/chat — proxy streaming vers le fournisseur du modèle demandé
 * (Claude, ChatGPT ou DeepSeek). Réponse : flux SSE de `StreamEvent`
 * (`data: {...}\n\n`).
 */
export async function POST(request: Request): Promise<Response> {
  const t = messagesFor(request);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: t.server.invalidJson }, { status: 400 });
  }
  const input = parseBody(body);
  if (!input) {
    return Response.json({ error: t.server.invalidRequest }, { status: 400 });
  }

  const provider = getModel(input.model).provider;
  if (!isProviderConfigured(provider)) {
    const { message, status } = describeProviderError(provider, new MissingApiKeyError(provider), t);
    return Response.json({ error: message }, { status });
  }
  const adapter = getAdapter(provider);

  const encoder = new TextEncoder();
  const upstream = new AbortController();
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StreamEvent) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };
      try {
        for await (const event of adapter.streamChat({
          model: input.model,
          system: systemPrompt(provider),
          messages: input.messages,
          signal: upstream.signal,
        })) {
          send(event);
        }
      } catch (err) {
        if (!closed) {
          console.error(`[api/chat:${provider}]`, err);
          send({ type: 'error', message: describeProviderError(provider, err, t).message });
        }
      } finally {
        if (!closed) {
          closed = true;
          controller.close();
        }
      }
    },
    cancel() {
      // Le client a interrompu la génération (bouton Stop) : on coupe l'appel amont.
      closed = true;
      upstream.abort();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
