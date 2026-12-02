import * as SQLite from 'expo-sqlite';

import { DEFAULT_MODEL, isModelId, type ModelId } from './models';
import type { ChatMessage, Conversation, MessageStatus, Role } from './types';

const DB_NAME = 'lueur.db';
const SCHEMA_VERSION = 2;

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function openAndMigrate(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
  `);
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        model TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY NOT NULL,
        conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'done',
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_messages_conversation
        ON messages (conversation_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_conversations_updated
        ON conversations (updated_at DESC);
      PRAGMA user_version = 1;
    `);
  }
  if (version < 2) {
    // v2 : multi-fournisseurs. Chaque réponse mémorise le modèle qui l'a
    // produite, et les réglages (fournisseur choisi…) sont persistés.
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        ALTER TABLE messages ADD COLUMN model TEXT;
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
        PRAGMA user_version = ${SCHEMA_VERSION};
      `);
    });
  }
  return db;
}

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = openAndMigrate().catch((err: unknown) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

interface ConversationRow {
  id: string;
  title: string;
  model: string;
  created_at: number;
  updated_at: number;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  status: string;
  model: string | null;
  created_at: number;
}

function toConversation(row: ConversationRow): Conversation {
  return {
    id: row.id,
    title: row.title,
    model: isModelId(row.model) ? row.model : DEFAULT_MODEL,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toMessage(row: MessageRow): ChatMessage {
  const role: Role = row.role === 'assistant' ? 'assistant' : 'user';
  const status: MessageStatus = row.status === 'stopped' ? 'stopped' : 'done';
  return {
    id: row.id,
    conversationId: row.conversation_id,
    role,
    content: row.content,
    status,
    createdAt: row.created_at,
    model: isModelId(row.model) ? row.model : null,
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Liste les conversations, filtrées par titre ou contenu si `query` est fourni. */
export async function listConversations(query?: string): Promise<Conversation[]> {
  const db = await getDb();
  const q = query?.trim();
  if (!q) {
    const rows = await db.getAllAsync<ConversationRow>(
      'SELECT * FROM conversations ORDER BY updated_at DESC',
    );
    return rows.map(toConversation);
  }
  const pattern = `%${escapeLike(q)}%`;
  const rows = await db.getAllAsync<ConversationRow>(
    `SELECT c.* FROM conversations c
     WHERE c.title LIKE ? ESCAPE '\\'
        OR EXISTS (
          SELECT 1 FROM messages m
          WHERE m.conversation_id = c.id AND m.content LIKE ? ESCAPE '\\'
        )
     ORDER BY c.updated_at DESC`,
    pattern,
    pattern,
  );
  return rows.map(toConversation);
}

export async function getConversation(id: string): Promise<Conversation | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<ConversationRow>(
    'SELECT * FROM conversations WHERE id = ?',
    id,
  );
  return row ? toConversation(row) : null;
}

export async function insertConversation(conversation: Conversation): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO conversations (id, title, model, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    conversation.id,
    conversation.title,
    conversation.model,
    conversation.createdAt,
    conversation.updatedAt,
  );
}

export async function renameConversation(id: string, title: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE conversations SET title = ? WHERE id = ?', title, id);
}

export async function setConversationModel(id: string, model: ModelId): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE conversations SET model = ? WHERE id = ?', model, id);
}

export async function touchConversation(id: string, updatedAt: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE conversations SET updated_at = ? WHERE id = ?', updatedAt, id);
}

export async function deleteConversation(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM conversations WHERE id = ?', id);
}

export async function getMessages(conversationId: string): Promise<ChatMessage[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<MessageRow>(
    'SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC',
    conversationId,
  );
  return rows.map(toMessage);
}

export async function insertMessage(message: ChatMessage): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT OR REPLACE INTO messages (id, conversation_id, role, content, status, model, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    message.id,
    message.conversationId,
    message.role,
    message.content,
    message.status,
    message.model,
    message.createdAt,
  );
}

export async function deleteMessage(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM messages WHERE id = ?', id);
}

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}
