import { describe, it, expect, beforeEach } from 'vitest';
import { resolveClientStateScope } from './clientStateScope';
import {
  clearIntelligenceSignals,
  getFeedbackStorageKey,
  getFeedbackSummary,
  getInsightFeedback,
  getPostponementsStorageKey,
  getTaskPostponement,
  recordInsightFeedback,
  recordTaskPostponement,
} from './intelligenceSignals';

const PREVIEW = resolveClientStateScope({ isPreview: true })!;
const USER_A = resolveClientStateScope({ isPreview: false, userId: 'account-a' })!;
const USER_B = resolveClientStateScope({ isPreview: false, userId: 'account-b' })!;

describe('intelligenceSignals persistence', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('records Accept/Dismiss feedback and summarizes it', () => {
    recordInsightFeedback(PREVIEW, {
      insightId: 'task-1:deadline_risk',
      targetTaskId: 'task-1',
      type: 'deadline_risk',
      action: 'dismissed',
      at: '2026-11-17T12:00:00Z',
    });
    recordInsightFeedback(PREVIEW, {
      insightId: 'task-2:deadline_risk',
      targetTaskId: 'task-2',
      type: 'deadline_risk',
      action: 'accepted',
      at: '2026-11-17T12:05:00Z',
    });

    expect(getInsightFeedback(PREVIEW)).toHaveLength(2);
    expect(getFeedbackSummary(PREVIEW)).toEqual({
      total: 2,
      byAction: { accepted: 1, dismissed: 1, snoozed: 0, edited: 0 },
    });
  });

  it('tracks repeated postponements per task', () => {
    expect(
      recordTaskPostponement(PREVIEW, 'task-1', '2026-11-17', '2026-11-18')
    ).toMatchObject({ count: 1, previousDueDates: ['2026-11-17'] });
    expect(
      recordTaskPostponement(PREVIEW, 'task-1', '2026-11-18', '2026-11-19')
    ).toMatchObject({ count: 2, previousDueDates: ['2026-11-17', '2026-11-18'] });
    expect(
      recordTaskPostponement(PREVIEW, 'task-1', '2026-11-19', '2026-11-16')
    ).toBeNull();

    expect(getTaskPostponement(PREVIEW, 'task-1')?.count).toBe(2);
    expect(getTaskPostponement(PREVIEW, 'other')).toBeUndefined();
  });

  it('resets all captured signals', () => {
    recordInsightFeedback(PREVIEW, { insightId: 'a', type: 'stale_task', action: 'dismissed' });
    recordTaskPostponement(PREVIEW, 'task-1', '2026-11-17', '2026-11-18');
    clearIntelligenceSignals(PREVIEW);

    expect(getInsightFeedback(PREVIEW)).toEqual([]);
    expect(getTaskPostponement(PREVIEW, 'task-1')).toBeUndefined();
  });

  it('ignores malformed stored data', () => {
    localStorage.setItem(getFeedbackStorageKey(PREVIEW)!, '{"bad":true}');
    localStorage.setItem(getPostponementsStorageKey(PREVIEW)!, '["bad"]');
    expect(getInsightFeedback(PREVIEW)).toEqual([]);
    expect(getTaskPostponement(PREVIEW, 'task-1')).toBeUndefined();
  });

  it('isolates feedback and postponements between preview and user accounts', () => {
    recordInsightFeedback(PREVIEW, { insightId: 'a', type: 'stale_task', action: 'dismissed' });
    recordTaskPostponement(PREVIEW, 'task-1', '2026-11-17', '2026-11-18');
    recordInsightFeedback(USER_A, { insightId: 'b', type: 'deadline_risk', action: 'accepted' });
    recordTaskPostponement(USER_A, 'task-2', '2026-11-17', '2026-11-20');

    expect(getInsightFeedback(PREVIEW)).toHaveLength(1);
    expect(getTaskPostponement(PREVIEW, 'task-1')?.count).toBe(1);
    expect(getTaskPostponement(PREVIEW, 'task-2')).toBeUndefined();
    expect(getInsightFeedback(USER_A)).toHaveLength(1);
    expect(getTaskPostponement(USER_A, 'task-2')?.count).toBe(1);
    expect(getInsightFeedback(USER_B)).toEqual([]);
    expect(getTaskPostponement(USER_B, 'task-1')).toBeUndefined();
    expect(getFeedbackStorageKey(USER_A)).toBe('vido:user:account-a:intelligence_feedback');
    expect(getPostponementsStorageKey(USER_B)).toBe('vido:user:account-b:intelligence_postponements');
  });

  it('does not duplicate dismissal feedback or record overdue dismissals', () => {
    const input = {
      insightId: 'task-3:deadline_risk',
      targetTaskId: 'task-3',
      type: 'deadline_risk',
      action: 'dismissed' as const,
    };
    recordInsightFeedback(USER_A, input);
    recordInsightFeedback(USER_A, input);
    recordInsightFeedback(USER_A, { ...input, timeline: 'overdue' as const });

    expect(getInsightFeedback(USER_A)).toHaveLength(1);
  });

  it('does not persist anything without an initialized scope', () => {
    recordInsightFeedback(null, { insightId: 'a', type: 'stale_task', action: 'dismissed' });
    expect(recordTaskPostponement(null, 'task-1', '2026-11-17', '2026-11-18')).toBeNull();
    expect(localStorage.length).toBe(0);
  });
});
