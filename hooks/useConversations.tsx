import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import * as db from '@/lib/db';
import { createId } from '@/lib/id';
import type { ModelId } from '@/lib/models';
import type { Conversation } from '@/lib/types';

interface ConversationsContextValue {
  /** Conversations visibles (filtrées si une recherche est en cours). */
  conversations: Conversation[];
  loaded: boolean;
  query: string;
  setQuery: (query: string) => void;
  /** Conversation affichée dans l'écran de chat (`null` = nouveau chat). */
  activeId: string | null;
  /**
   * Change quand l'utilisateur ouvre explicitement une conversation : déclenche
   * le rechargement des messages et le fondu enchaîné. N'est PAS modifié quand
   * un brouillon devient une conversation enregistrée (premier message).
   */
  viewKey: number;
  openConversation: (id: string | null) => void;
  attachActive: (id: string) => void;
  createConversation: (input: { title: string; model: ModelId }) => Promise<Conversation>;
  renameConversation: (id: string, title: string) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  setConversationModel: (id: string, model: ModelId) => Promise<void>;
  touchConversation: (id: string) => void;
}

const ConversationsContext = createContext<ConversationsContextValue | null>(null);

function sortByRecent(list: Conversation[]): Conversation[] {
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function ConversationsProvider({ children }: { children: ReactNode }) {
  const [all, setAll] = useState<Conversation[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Conversation[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [viewKey, setViewKey] = useState(0);
  const activeIdRef = useRef<string | null>(null);
  const searchToken = useRef(0);

  useEffect(() => {
    db.listConversations()
      .then((list) => setAll(list))
      .catch((err: unknown) => console.warn('[db] chargement impossible', err))
      .finally(() => setLoaded(true));
  }, []);

  const runSearch = useCallback((q: string) => {
    const token = ++searchToken.current;
    if (!q.trim()) {
      setSearchResults(null);
      return;
    }
    db.listConversations(q)
      .then((results) => {
        if (token === searchToken.current) setSearchResults(results);
      })
      .catch(() => {});
  }, []);

  // Recherche (titres + contenu des messages), avec un léger anti-rebond.
  useEffect(() => {
    const timer = setTimeout(() => runSearch(query), 150);
    return () => clearTimeout(timer);
  }, [query, runSearch]);

  const queryRef = useRef(query);
  queryRef.current = query;
  const refreshSearch = useCallback(() => {
    if (queryRef.current.trim()) runSearch(queryRef.current);
  }, [runSearch]);

  const openConversation = useCallback((id: string | null) => {
    if (id === activeIdRef.current && id !== null) return;
    activeIdRef.current = id;
    setActiveId(id);
    setViewKey((k) => k + 1);
  }, []);

  const attachActive = useCallback((id: string) => {
    activeIdRef.current = id;
    setActiveId(id);
  }, []);

  const createConversation = useCallback(
    async ({ title, model }: { title: string; model: ModelId }) => {
      const now = Date.now();
      const conversation: Conversation = { id: createId(), title, model, createdAt: now, updatedAt: now };
      await db.insertConversation(conversation);
      setAll((list) => [conversation, ...list]);
      refreshSearch();
      return conversation;
    },
    [refreshSearch],
  );

  const renameConversation = useCallback(
    async (id: string, title: string) => {
      const clean = title.trim();
      if (!clean) return;
      setAll((list) => list.map((c) => (c.id === id ? { ...c, title: clean } : c)));
      setSearchResults((list) => list?.map((c) => (c.id === id ? { ...c, title: clean } : c)) ?? null);
      await db.renameConversation(id, clean);
    },
    [],
  );

  const deleteConversation = useCallback(
    async (id: string) => {
      setAll((list) => list.filter((c) => c.id !== id));
      setSearchResults((list) => list?.filter((c) => c.id !== id) ?? null);
      if (activeIdRef.current === id) openConversation(null);
      await db.deleteConversation(id);
    },
    [openConversation],
  );

  const setConversationModel = useCallback(async (id: string, model: ModelId) => {
    setAll((list) => list.map((c) => (c.id === id ? { ...c, model } : c)));
    await db.setConversationModel(id, model);
  }, []);

  const touchConversation = useCallback(
    (id: string) => {
      const now = Date.now();
      setAll((list) => sortByRecent(list.map((c) => (c.id === id ? { ...c, updatedAt: now } : c))));
      db.touchConversation(id, now).then(refreshSearch).catch(() => {});
    },
    [refreshSearch],
  );

  const value = useMemo<ConversationsContextValue>(
    () => ({
      conversations: query.trim() ? (searchResults ?? []) : all,
      loaded,
      query,
      setQuery,
      activeId,
      viewKey,
      openConversation,
      attachActive,
      createConversation,
      renameConversation,
      deleteConversation,
      setConversationModel,
      touchConversation,
    }),
    [
      all,
      searchResults,
      loaded,
      query,
      activeId,
      viewKey,
      openConversation,
      attachActive,
      createConversation,
      renameConversation,
      deleteConversation,
      setConversationModel,
      touchConversation,
    ],
  );

  return <ConversationsContext.Provider value={value}>{children}</ConversationsContext.Provider>;
}

export function useConversations(): ConversationsContextValue {
  const ctx = useContext(ConversationsContext);
  if (!ctx) throw new Error('useConversations doit être utilisé dans <ConversationsProvider>.');
  return ctx;
}
