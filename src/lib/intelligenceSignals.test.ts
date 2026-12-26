import { describe, it, expect, beforeEach } from 'vitest';
import {
  clearIntelligenceSignals,
  getFeedbackSummary,
  getInsightFeedback,
  getTaskPostponement,
  recordInsightFeedback,
  recordTaskPostponement,
} from './intelligenceSignals';

describe('intelligenceSignals persistence', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('records Accept/Dismiss feedback and summarizes it', () => {
    recordInsightFeedback({
      insightId: 'task-1:deadline_risk',
      targetTaskId: 'task-1',
      type: 'deadline_risk',
      action: 'dismissed',
      at: '2026-11-17T12:00:00Z',
    });
    recordInsightFeedback({
      insightId: 'task-2:deadline_risk',
      targetTaskId: 'task-2',
      type: 'deadline_risk',
      action: 'accepted',
      at: '2026-11-17T12:05:00Z',
    });

    expect(getInsightFeedback()).toHaveLength(2);
    expect(getFeedbackSummary()).toEqual({
      total: 2,
      byAction: { accepted: 1, dismissed: 1, snoozed: 0, edited: 0 },
    });
  });

  it('tracks repeated postponements per task', () => {
    expect(
      recordTaskPostponement('task-1', '2026-11-17', '2026-11-18')
    ).toMatchObject({ count: 1, previousDueDates: ['2026-11-17'] });
    expect(
      recordTaskPostponement('task-1', '2026-11-18', '2026-11-19')
    ).toMatchObject({ count: 2, previousDueDates: ['2026-11-17', '2026-11-18'] });
    expect(
      recordTaskPostponement('task-1', '2026-11-19', '2026-11-16')
    ).toBeNull();

    expect(getTaskPostponement('task-1')?.count).toBe(2);
    expect(getTaskPostponement('other')).toBeUndefined();
  });

  it('resets all captured signals', () => {
    recordInsightFeedback({ insightId: 'a', type: 'stale_task', action: 'dismissed' });
    recordTaskPostponement('task-1', '2026-11-17', '2026-11-18');
    clearIntelligenceSignals();

    expect(getInsightFeedback()).toEqual([]);
    expect(getTaskPostponement('task-1')).toBeUndefined();
  });

  it('ignores malformed stored data', () => {
    localStorage.setItem('vido_intelligence_feedback', '{"bad":true}');
    localStorage.setItem('vido_intelligence_postponements', '["bad"]');
    expect(getInsightFeedback()).toEqual([]);
    expect(getTaskPostponement('task-1')).toBeUndefined();
  });
});
