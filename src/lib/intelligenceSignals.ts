import type { InsightAction } from '../data/insight';
import type { NotificationTimeline } from '../data/taskNotifications';
import {
  scopedChangeEvent,
  scopedStorageKey,
  type ClientStateScope,
} from './clientStateScope';
import {
  recordPostponement,
  summarizeFeedback,
  type FeedbackSummary,
  type InsightFeedbackEntry,
  type PostponementRecord,
} from '../data/intelligenceSignals';

const FEEDBACK_KEY_NAME = 'intelligence_feedback';
const POSTPONEMENTS_KEY_NAME = 'intelligence_postponements';
const MAX_FEEDBACK_ENTRIES = 500;

export function getFeedbackStorageKey(scope: ClientStateScope | null): string | null {
  return scopedStorageKey(scope, FEEDBACK_KEY_NAME);
}

export function getPostponementsStorageKey(
  scope: ClientStateScope | null
): string | null {
  return scopedStorageKey(scope, POSTPONEMENTS_KEY_NAME);
}

function safeRead<T>(key: string | null, fallback: T): T {
  if (!key) return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeAndNotify(
  scope: ClientStateScope | null,
  key: string | null,
  value: unknown
): void {
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors (private browsing / quota).
  }
  const eventName = scopedChangeEvent(scope, 'intelligence-signals');
  if (eventName && typeof window !== 'undefined') {
    window.dispatchEvent(new Event(eventName));
  }
}

export function getInsightFeedback(
  scope: ClientStateScope | null
): InsightFeedbackEntry[] {
  const parsed = safeRead<unknown>(getFeedbackStorageKey(scope), []);
  return Array.isArray(parsed) ? (parsed as InsightFeedbackEntry[]) : [];
}

/**
 * Records Accept/Dismiss feedback once per insight and action. Repeated clicks
 * or repeated state updates never create duplicate feedback entries.
 */
export function recordInsightFeedback(
  scope: ClientStateScope | null,
  input: {
    insightId: string;
    targetTaskId?: string;
    type: string;
    action: InsightAction;
    timeline?: NotificationTimeline;
    at?: string;
  }
): InsightFeedbackEntry[] {
  const entries = getInsightFeedback(scope);
  if (input.action === 'dismissed' && input.timeline === 'overdue') {
    return entries;
  }
  if (entries.some(
    (entry) => entry.insightId === input.insightId && entry.action === input.action
  )) {
    return entries;
  }
  const entry: InsightFeedbackEntry = {
    id: `${input.insightId}:${input.action}:${Date.now()}`,
    insightId: input.insightId,
    targetTaskId: input.targetTaskId,
    type: input.type,
    action: input.action,
    at: input.at ?? new Date().toISOString(),
  };
  const next = [...entries, entry].slice(-MAX_FEEDBACK_ENTRIES);
  writeAndNotify(scope, getFeedbackStorageKey(scope), next);
  return next;
}

export function getFeedbackSummary(
  scope: ClientStateScope | null
): FeedbackSummary {
  return summarizeFeedback(getInsightFeedback(scope));
}

export function getTaskPostponements(
  scope: ClientStateScope | null
): Record<string, PostponementRecord> {
  const parsed = safeRead<unknown>(getPostponementsStorageKey(scope), {});
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  return parsed as Record<string, PostponementRecord>;
}

export function getTaskPostponement(
  scope: ClientStateScope | null,
  taskId: string
): PostponementRecord | undefined {
  return getTaskPostponements(scope)[taskId];
}

/** Records a deadline push for a task and returns the updated record (or null if not a push). */
export function recordTaskPostponement(
  scope: ClientStateScope | null,
  taskId: string,
  previousDueDate: string,
  nextDueDate: string,
  changedAt = new Date().toISOString()
): PostponementRecord | null {
  const key = getPostponementsStorageKey(scope);
  if (!key) return null;
  const all = getTaskPostponements(scope);
  const next = recordPostponement(
    all[taskId],
    previousDueDate,
    nextDueDate,
    changedAt
  );
  if (!next) return null;
  writeAndNotify(scope, key, { ...all, [taskId]: next });
  return next;
}

/** Clears all locally captured intelligence signals (reset learned profile). */
export function clearIntelligenceSignals(scope: ClientStateScope | null): void {
  writeAndNotify(scope, getFeedbackStorageKey(scope), []);
  writeAndNotify(scope, getPostponementsStorageKey(scope), {});
}
