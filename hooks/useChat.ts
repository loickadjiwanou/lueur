import { useCallback, useEffect, useRef, useState } from 'react';

import * as db from '@/lib/db';
import { haptics } from '@/lib/haptics';
import { createId } from '@/lib/id';
import { defaultModelFor, getModel, resolveModel, type ModelId } from '@/lib/models';
import { getMessages } from '@/lib/i18n';
import { ASSISTANT_NAME } from '@/lib/providers';
import { requestTitle, streamChat } from '@/lib/stream';
import type { ChatMessage, WireMessage } from '@/lib/types';

import { useConversations } from './useConversations';
import { useSettings } from './useSettings';

export type ChatStatus = 'idle' | 'waiting' | 'streaming';

/** Intervalle de rafraîchissement de l'UI pendant le streaming (~20 fps de texte). */
const FLUSH_MS = 50;

/** Titre provisoire, remplacé par le titre généré par l'IA après le premier échange. */
export function fallbackTitle(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > 42 ? `${line.slice(0, 41).trimEnd()}…` : line;
}

function toWire(messages: ChatMessage[]): WireMessage[] {
  return messages
    .filter((m) => m.content.trim().length > 0)
    .map(({ role, content }) => ({ role, content }));
}

function upsert(list: ChatMessage[], message: ChatMessage): ChatMessage[] {
  const index = list.findIndex((m) => m.id === message.id);
  if (index === -1) return [...list, message];
  const next = list.slice();
  next[index] = message;
  return next;
}

export function useChat() {
  const {
    activeId,
    viewKey,
    attachActive,
    createConversation,
    touchConversation,
    renameConversation,
    setConversationModel,
  } = useConversations();
  const { provider, locale } = useSettings();
  // Lu dans les callbacks asynchrones : toujours la langue courante, sans les recréer.
  const localeRef = useRef(locale);
  localeRef.current = locale;
  const t = () => getMessages(localeRef.current);

  const [messages, setMessagesState] = useState<ChatMessage[]>([]);
  const messagesRef = useRef<ChatMessage[]>([]);
  const [initialIds, setInitialIds] = useState<ReadonlySet<string>>(() => new Set());
  const [status, setStatusState] = useState<ChatStatus>('idle');
  const statusRef = useRef<ChatStatus>('idle');
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [model, setModelState] = useState<ModelId>(() => defaultModelFor(provider));
  const modelRef = useRef<ModelId>(model);
  const providerRef = useRef(provider);

  const abortRef = useRef<AbortController | null>(null);
  const convIdRef = useRef<string | null>(activeId);
  const runIdRef = useRef(0);
  const loadToken = useRef(0);

  const setMessages = useCallback((updater: (prev: ChatMessage[]) => ChatMessage[]) => {
    const next = updater(messagesRef.current);
    messagesRef.current = next;
    setMessagesState(next);
  }, []);

  const setStatus = useCallback((next: ChatStatus) => {
    statusRef.current = next;
    setStatusState(next);
  }, []);

  const applyModel = useCallback((next: ModelId) => {
    modelRef.current = next;
    setModelState(next);
  }, []);

  // L'IA choisie dans les réglages a changé : la conversation affichée continue
  // avec le modèle par défaut de la nouvelle IA (le modèle est enregistré sur
  // chaque réponse, l'historique reste donc correctement attribué).
  useEffect(() => {
    providerRef.current = provider;
    if (getModel(modelRef.current).provider !== provider) applyModel(defaultModelFor(provider));
  }, [applyModel, provider]);

  // L'utilisateur a ouvert une autre conversation (ou un nouveau chat) :
  // on interrompt la génération en cours et on charge l'historique.
  useEffect(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    runIdRef.current++;
    const id = activeId;
    convIdRef.current = id;
    const token = ++loadToken.current;
    setError(null);
    setStreamingId(null);
    setStatus('idle');
    if (!id) {
      setInitialIds(new Set());
      setMessages(() => []);
      return;
    }
    Promise.all([db.getMessages(id), db.getConversation(id)])
      .then(([loaded, conversation]) => {
        if (token !== loadToken.current) return;
        setInitialIds(new Set(loaded.map((m) => m.id)));
        setMessages(() => loaded);
        // Le modèle mémorisé n'est repris que s'il appartient à l'IA active.
        if (conversation) applyModel(resolveModel(conversation.model, providerRef.current));
        // Dernier message sans réponse (échec précédent) : on propose de réessayer.
        if (loaded.at(-1)?.role === 'user') setError(t().chatErrors.missingReply);
      })
      .catch((err: unknown) => {
        if (token === loadToken.current) setError(t().chatErrors.loadFailed);
        console.warn('[db]', err);
      });
    // `viewKey` est le seul déclencheur voulu : `activeId` change aussi quand un
    // brouillon est enregistré, ce qui ne doit pas recharger l'écran.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewKey]);

  /** Lance une génération à partir de `history` (qui se termine par un message utilisateur). */
  const runCompletion = useCallback(
    async (history: ChatMessage[], convId: string) => {
      abortRef.current?.abort();
      const runId = ++runIdRef.current;
      const controller = new AbortController();
      abortRef.current = controller;
      const assistantId = createId();
      const createdAt = Date.now();
      const usedModel = modelRef.current;
      const isCurrent = () => runIdRef.current === runId && convIdRef.current === convId;

      setError(null);
      setStatus('waiting');
      setStreamingId(assistantId);

      let text = '';
      let stopReason: string | null | undefined;
      let failure: string | null = null;
      let timer: ReturnType<typeof setTimeout> | null = null;

      const flush = () => {
        timer = null;
        if (!isCurrent()) return;
        setMessages((prev) =>
          upsert(prev, {
            id: assistantId,
            conversationId: convId,
            role: 'assistant',
            content: text,
            createdAt,
            status: 'done',
            model: usedModel,
          }),
        );
      };

      try {
        for await (const event of streamChat({
          model: usedModel,
          messages: toWire(history),
          signal: controller.signal,
          locale: localeRef.current,
        })) {
          if (event.type === 'text') {
            const first = text.length === 0;
            text += event.text;
            if (first) {
              if (isCurrent()) setStatus('streaming');
              flush();
            } else if (!timer) {
              timer = setTimeout(flush, FLUSH_MS);
            }
          } else if (event.type === 'error') {
            failure = event.message;
            break;
          } else {
            stopReason = event.stopReason;
          }
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          failure = err instanceof Error ? err.message : t().chatErrors.unexpected;
        }
      }
      if (timer) clearTimeout(timer);

      const stopped = controller.signal.aborted;
      if (!failure && !stopped && stopReason === undefined) failure = t().chatErrors.interrupted;
      if (!failure && stopReason === 'refusal' && !text.trim()) failure = t().chatErrors.refusal(ASSISTANT_NAME);

      let saved: ChatMessage | null = null;
      if (text.trim()) {
        saved = {
          id: assistantId,
          conversationId: convId,
          role: 'assistant',
          content: text,
          createdAt,
          status: stopped || failure ? 'stopped' : 'done',
          model: usedModel,
        };
        // Même si l'utilisateur a changé de conversation, la réponse partielle est conservée.
        await db.insertMessage(saved).catch((err: unknown) => console.warn('[db]', err));
        touchConversation(convId);
      }

      if (isCurrent()) {
        const finalMessage = saved;
        setMessages((prev) =>
          finalMessage ? upsert(prev, finalMessage) : prev.filter((m) => m.id !== assistantId),
        );
        setStreamingId(null);
        setStatus('idle');
        setError(failure);
        abortRef.current = null;
        if (failure) haptics.error();
      }
      return { completed: !stopped && !failure };
    },
    [setMessages, setStatus, touchConversation],
  );

  /** Après le premier échange, remplace le titre provisoire par un titre généré. */
  const maybeGenerateTitle = useCallback(
    async (convId: string) => {
      const list = messagesRef.current;
      const [user, assistant] = list;
      if (list.length !== 2 || user?.role !== 'user' || assistant?.role !== 'assistant') return;
      const conversation = await db.getConversation(convId);
      if (!conversation || conversation.title !== fallbackTitle(user.content)) return;
      const title = await requestTitle(
        assistant.model ?? modelRef.current,
        user.content,
        assistant.content,
        localeRef.current,
      );
      if (title) await renameConversation(convId, title);
    },
    [renameConversation],
  );

  const send = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || statusRef.current !== 'idle') return;
      setStatus('waiting');
      setError(null);

      let convId = convIdRef.current;
      try {
        if (!convId) {
          const conversation = await createConversation({
            title: fallbackTitle(text),
            model: modelRef.current,
          });
          convId = conversation.id;
          convIdRef.current = convId;
          attachActive(convId);
        }
        const userMessage: ChatMessage = {
          id: createId(),
          conversationId: convId,
          role: 'user',
          content: text,
          createdAt: Date.now(),
          status: 'done',
          model: null,
        };
        setMessages((prev) => [...prev, userMessage]);
        await db.insertMessage(userMessage);
        touchConversation(convId);
      } catch (err) {
        console.warn('[db]', err);
        setStatus('idle');
        setError(t().chatErrors.saveFailed);
        return;
      }

      const result = await runCompletion(messagesRef.current, convId);
      if (result.completed) void maybeGenerateTitle(convId);
    },
    [attachActive, createConversation, maybeGenerateTitle, runCompletion, setMessages, setStatus, touchConversation],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  /** Supprime la dernière réponse de l'IA et en génère une nouvelle. */
  const regenerate = useCallback(async () => {
    const convId = convIdRef.current;
    const last = messagesRef.current.at(-1);
    if (!convId || statusRef.current !== 'idle' || last?.role !== 'assistant') return;
    setMessages((prev) => prev.filter((m) => m.id !== last.id));
    await db.deleteMessage(last.id).catch(() => {});
    const result = await runCompletion(messagesRef.current, convId);
    if (result.completed) void maybeGenerateTitle(convId);
  }, [maybeGenerateTitle, runCompletion, setMessages]);

  /** Bouton « Réessayer » après une erreur. */
  const retry = useCallback(async () => {
    const convId = convIdRef.current;
    if (!convId || statusRef.current !== 'idle') return;
    if (messagesRef.current.at(-1)?.role === 'assistant') {
      await regenerate();
      return;
    }
    const result = await runCompletion(messagesRef.current, convId);
    if (result.completed) void maybeGenerateTitle(convId);
  }, [maybeGenerateTitle, regenerate, runCompletion]);

  const setModel = useCallback(
    (next: ModelId) => {
      applyModel(next);
      const convId = convIdRef.current;
      if (convId) setConversationModel(convId, next).catch(() => {});
    },
    [applyModel, setConversationModel],
  );

  return {
    conversationId: activeId,
    viewKey,
    messages,
    initialIds,
    status,
    streamingId,
    error,
    model,
    setModel,
    send,
    stop,
    regenerate,
    retry,
  };
}
