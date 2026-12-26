import type { InsightAction } from '../data/insight';
import {
  recordPostponement,
  summarizeFeedback,
  type FeedbackSummary,
  type InsightFeedbackEntry,
  type PostponementRecord,
} from '../data/intelligenceSignals';

const FEEDBACK_STORAGE_KEY = 'vido_intelligence_feedback';
const POSTPONEMENTS_STORAGE_KEY = 'vido_intelligence_postponements';
const MAX_FEEDBACK_ENTRIES = 500;
const SIGNALS_CHANGE_EVENT = 'vido:intelligence-signals-changed';

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeAndNotify(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors (private browsing / quota).
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SIGNALS_CHANGE_EVENT));
  }
}

export function getInsightFeedback(): InsightFeedbackEntry[] {
  const parsed = safeRead<unknown>(FEEDBACK_STORAGE_KEY, []);
  return Array.isArray(parsed) ? (parsed as InsightFeedbackEntry[]) : [];
}

export function recordInsightFeedback(input: {
  insightId: string;
  targetTaskId?: string;
  type: string;
  action: InsightAction;
  at?: string;
}): InsightFeedbackEntry[] {
  const entry: InsightFeedbackEntry = {
    id: `${input.insightId}:${input.action}:${Date.now()}`,
    insightId: input.insightId,
    targetTaskId: input.targetTaskId,
    type: input.type,
    action: input.action,
    at: input.at ?? new Date().toISOString(),
  };
  const next = [...getInsightFeedback(), entry].slice(-MAX_FEEDBACK_ENTRIES);
  writeAndNotify(FEEDBACK_STORAGE_KEY, next);
  return next;
}

export function getFeedbackSummary(): FeedbackSummary {
  return summarizeFeedback(getInsightFeedback());
}

export function getTaskPostponements(): Record<string, PostponementRecord> {
  const parsed = safeRead<unknown>(POSTPONEMENTS_STORAGE_KEY, {});
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  return parsed as Record<string, PostponementRecord>;
}

export function getTaskPostponement(taskId: string): PostponementRecord | undefined {
  return getTaskPostponements()[taskId];
}

/** Records a deadline push for a task and returns the updated record (or null if not a push). */
export function recordTaskPostponement(
  taskId: string,
  previousDueDate: string,
  nextDueDate: string,
  changedAt = new Date().toISOString()
): PostponementRecord | null {
  const all = getTaskPostponements();
  const next = recordPostponement(
    all[taskId],
    previousDueDate,
    nextDueDate,
    changedAt
  );
  if (!next) return null;
  writeAndNotify(POSTPONEMENTS_STORAGE_KEY, { ...all, [taskId]: next });
  return next;
}

/** Clears all locally captured intelligence signals (reset learned profile). */
export function clearIntelligenceSignals(): void {
  writeAndNotify(FEEDBACK_STORAGE_KEY, []);
  writeAndNotify(POSTPONEMENTS_STORAGE_KEY, {});
}
