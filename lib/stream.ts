import { fetch } from 'expo/fetch';

import { apiUrl } from './api';
import { getMessages, type Locale, type Messages } from './i18n';
import type { ModelId } from './models';
import { isProviderId, type ProviderAvailability } from './providers';
import type { StreamEvent, WireMessage } from './types';

export class ChatRequestError extends Error {}

function isStreamEvent(value: unknown): value is StreamEvent {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as { type?: unknown; text?: unknown; message?: unknown };
  return (
    (v.type === 'text' && typeof v.text === 'string') ||
    v.type === 'done' ||
    (v.type === 'error' && typeof v.message === 'string')
  );
}

/** Extrait l'évènement d'un bloc SSE (lignes `data:` concaténées). */
function parseSseBlock(block: string): StreamEvent | null {
  const data = block
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trimStart())
    .join('\n');
  if (!data) return null;
  try {
    const parsed: unknown = JSON.parse(data);
    return isStreamEvent(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function networkMessage(err: unknown, t: Messages): string {
  const raw = err instanceof Error ? err.message : '';
  if (/network|failed to fetch|connect|timed? ?out/i.test(raw)) return t.network.unreachable;
  return raw || t.network.unexpected;
}

async function readError(response: Response, t: Messages): Promise<string> {
  try {
    const json = (await response.json()) as { error?: unknown };
    if (typeof json.error === 'string') return json.error;
  } catch {
    // Corps non JSON : on retombe sur le code HTTP.
  }
  return t.network.status(response.status);
}

/** La langue de l'app est transmise au serveur pour traduire ses messages d'erreur. */
function headers(locale: Locale, extra: Record<string, string> = {}): Record<string, string> {
  return { 'Accept-Language': locale, ...extra };
}

/**
 * Appelle `/api/chat` et produit les évènements SSE au fil de l'eau.
 * Lève `ChatRequestError` (message lisible) en cas d'échec ; une annulation
 * via `signal` interrompt simplement l'itération.
 */
export async function* streamChat(params: {
  model: ModelId;
  messages: WireMessage[];
  signal: AbortSignal;
  locale: Locale;
}): AsyncGenerator<StreamEvent> {
  const t = getMessages(params.locale);
  let response: Awaited<ReturnType<typeof fetch>>;
  try {
    response = await fetch(apiUrl('/api/chat'), {
      method: 'POST',
      headers: headers(params.locale, { 'Content-Type': 'application/json', Accept: 'text/event-stream' }),
      body: JSON.stringify({ model: params.model, messages: params.messages }),
      signal: params.signal,
    });
  } catch (err) {
    if (params.signal.aborted) return;
    throw new ChatRequestError(networkMessage(err, t));
  }

  if (!response.ok) {
    throw new ChatRequestError(await readError(response as unknown as Response, t));
  }
  if (!response.body) throw new ChatRequestError(t.network.emptyResponse);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const onAbort = () => {
    reader.cancel().catch(() => {});
  };
  params.signal.addEventListener('abort', onAbort);

  try {
    while (true) {
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        chunk = await reader.read();
      } catch (err) {
        if (params.signal.aborted) return;
        throw new ChatRequestError(networkMessage(err, t));
      }
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true }).replace(/\r\n/g, '\n');
      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        const event = parseSseBlock(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        if (event) yield event;
        if (params.signal.aborted) return;
        boundary = buffer.indexOf('\n\n');
      }
    }
    const tail = parseSseBlock(buffer + decoder.decode());
    if (tail) yield tail;
  } finally {
    params.signal.removeEventListener('abort', onAbort);
  }
}

/**
 * Demande un titre court à `/api/title`, généré par le fournisseur de `model`.
 * Renvoie `null` en cas d'échec.
 */
export async function requestTitle(
  model: ModelId,
  user: string,
  assistant: string,
  locale: Locale,
): Promise<string | null> {
  try {
    const response = await fetch(apiUrl('/api/title'), {
      method: 'POST',
      headers: headers(locale, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ model, user, assistant }),
    });
    if (!response.ok) return null;
    const json = (await response.json()) as { title?: unknown };
    return typeof json.title === 'string' && json.title.trim() ? json.title.trim() : null;
  } catch {
    return null;
  }
}

/**
 * Demande à `/api/providers` quels fournisseurs ont une clé API côté serveur.
 * Lève `ChatRequestError` si le serveur est injoignable ou la réponse invalide.
 */
export async function fetchProviders(locale: Locale, signal?: AbortSignal): Promise<ProviderAvailability> {
  const t = getMessages(locale);
  let response: Awaited<ReturnType<typeof fetch>>;
  try {
    response = await fetch(apiUrl('/api/providers'), {
      headers: headers(locale, { Accept: 'application/json' }),
      signal,
    });
  } catch (err) {
    throw new ChatRequestError(networkMessage(err, t));
  }
  if (!response.ok) throw new ChatRequestError(await readError(response as unknown as Response, t));
  const json = (await response.json()) as { providers?: unknown };
  const raw = json.providers;
  if (typeof raw !== 'object' || raw === null) throw new ChatRequestError(t.network.invalidResponse);
  const availability: ProviderAvailability = { anthropic: false, openai: false, deepseek: false };
  for (const [id, available] of Object.entries(raw)) {
    if (isProviderId(id)) availability[id] = available === true;
  }
  return availability;
}
