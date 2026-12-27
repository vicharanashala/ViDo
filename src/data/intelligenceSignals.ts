import type { InsightAction } from './insight';

export interface PostponementRecord {
  /** Number of times the task's due date has been pushed later. */
  count: number;
  /** Previous due dates, oldest first (bounded). */
  previousDueDates: string[];
  lastChangedAt: string;
}

export interface InsightFeedbackEntry {
  id: string;
  insightId: string;
  targetTaskId?: string;
  type: string;
  action: InsightAction;
  at: string;
}

export interface FeedbackSummary {
  total: number;
  byAction: Record<InsightAction, number>;
}

const MAX_PREVIOUS_DUE_DATES = 10;

/**
 * Pure reducer for postponement signals. Only records genuine pushes into the
 * future (moving a deadline earlier is not a postponement).
 */
export function recordPostponement(
  existing: PostponementRecord | undefined,
  previousDueDate: string,
  nextDueDate: string,
  changedAt: string
): PostponementRecord | null {
  if (!previousDueDate || !nextDueDate || nextDueDate <= previousDueDate) {
    return null;
  }

  const previousDueDates = [
    ...(existing?.previousDueDates ?? []),
    previousDueDate,
  ].slice(-MAX_PREVIOUS_DUE_DATES);

  return {
    count: (existing?.count ?? 0) + 1,
    previousDueDates,
    lastChangedAt: changedAt,
  };
}

/** Aggregates stored Accept/Dismiss feedback for lightweight evaluation. */
export function summarizeFeedback(entries: InsightFeedbackEntry[]): FeedbackSummary {
  const byAction: Record<InsightAction, number> = {
    accepted: 0,
    dismissed: 0,
    snoozed: 0,
    edited: 0,
  };
  for (const entry of entries) {
    if (entry.action in byAction) {
      byAction[entry.action] += 1;
    }
  }
  return { total: entries.length, byAction };
}
