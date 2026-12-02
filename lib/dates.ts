import { intlLocale, type Locale } from './i18n';
import type { Conversation } from './types';

export type DateGroupKey = 'today' | 'yesterday' | 'week' | 'older';

export interface ConversationGroup {
  key: DateGroupKey;
  title: string;
  data: Conversation[];
}

const ORDER: DateGroupKey[] = ['today', 'yesterday', 'week', 'older'];

function startOfDay(date: Date): number {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

const DAY = 24 * 60 * 60 * 1000;

export function groupKeyFor(timestamp: number, now: Date = new Date()): DateGroupKey {
  const today = startOfDay(now);
  if (timestamp >= today) return 'today';
  if (timestamp >= today - DAY) return 'yesterday';
  if (timestamp >= today - 7 * DAY) return 'week';
  return 'older';
}

/** Regroupe des conversations (déjà triées par date décroissante), avec les titres traduits. */
export function groupConversations(
  conversations: Conversation[],
  titles: Record<DateGroupKey, string>,
  now: Date = new Date(),
): ConversationGroup[] {
  const buckets: Record<DateGroupKey, Conversation[]> = {
    today: [],
    yesterday: [],
    week: [],
    older: [],
  };
  for (const c of conversations) {
    buckets[groupKeyFor(c.updatedAt, now)].push(c);
  }
  return ORDER.filter((k) => buckets[k].length > 0).map((key) => ({
    key,
    title: titles[key],
    data: buckets[key],
  }));
}

export function formatTime(timestamp: number, locale: Locale, now: Date = new Date()): string {
  const date = new Date(timestamp);
  const key = groupKeyFor(timestamp, now);
  if (key === 'today' || key === 'yesterday') {
    return date.toLocaleTimeString(intlLocale(locale), { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString(intlLocale(locale), { day: 'numeric', month: 'short' });
}
