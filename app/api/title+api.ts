import { getModel, isModelId, TITLE_MODELS, type ModelId } from '@/lib/models';
import { messagesFor } from '@/lib/server/locale';
import { describeProviderError, getAdapter } from '@/lib/server/providers';

const MAX_INPUT = 4000;

const SYSTEM =
  "Tu génères le titre d'une conversation pour un historique de chat. Réponds uniquement par le titre : 2 à 6 mots, dans la langue de l'utilisateur, sans guillemets, sans emoji et sans ponctuation finale.";

function clean(raw: string): string {
  return raw
    .replace(/^["'«»“”\s#*]+|["'«»“”\s.]+$/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 60)
    .trim();
}

/**
 * POST /api/title — génère un titre court pour une conversation, avec le
 * modèle rapide du fournisseur de la conversation (Haiku, GPT Luna, DeepSeek Flash).
 * Corps : `{ model: ModelId, user: string, assistant: string }` → `{ title: string }`.
 */
export async function POST(request: Request): Promise<Response> {
  const t = messagesFor(request);
  let user = '';
  let assistant = '';
  let conversationModel: ModelId;
  try {
    const body = (await request.json()) as { model?: unknown; user?: unknown; assistant?: unknown };
    if (!isModelId(body.model)) throw new Error('model');
    if (typeof body.user !== 'string' || !body.user.trim()) throw new Error('user');
    conversationModel = body.model;
    user = body.user.slice(0, MAX_INPUT);
    assistant = typeof body.assistant === 'string' ? body.assistant.slice(0, MAX_INPUT) : '';
  } catch {
    return Response.json({ error: t.server.invalidRequest }, { status: 400 });
  }

  const provider = getModel(conversationModel).provider;
  try {
    const result = await getAdapter(provider).complete({
      model: TITLE_MODELS[provider],
      system: SYSTEM,
      maxTokens: 256,
      prompt: `<message_utilisateur>\n${user}\n</message_utilisateur>\n<reponse_assistant>\n${assistant}\n</reponse_assistant>\n\nDonne le titre de cette conversation.`,
    });
    if (result.refused) {
      return Response.json({ error: t.server.titleUnavailable }, { status: 422 });
    }
    const title = clean(result.text);
    if (!title) return Response.json({ error: t.server.titleEmpty }, { status: 422 });
    return Response.json({ title });
  } catch (err) {
    console.error(`[api/title:${provider}]`, err);
    const { message, status } = describeProviderError(provider, err, t);
    return Response.json({ error: message }, { status });
  }
}
