import { describe, it, expect } from 'vitest';
import {
  recordPostponement,
  summarizeFeedback,
  type InsightFeedbackEntry,
} from './intelligenceSignals';

describe('intelligence signals (pure)', () => {
  it('records only genuine pushes into the future and bounds history', () => {
    let record = recordPostponement(undefined, '2026-11-17', '2026-11-17', '2026-11-17T12:00:00Z');
    expect(record).toBeNull();

    record = recordPostponement(undefined, '2026-11-17', '2026-11-18', '2026-11-17T12:00:00Z');
    expect(record).toEqual({
      count: 1,
      previousDueDates: ['2026-11-17'],
      lastChangedAt: '2026-11-17T12:00:00Z',
    });

    for (let i = 0; i < 12; i += 1) {
      record = recordPostponement(
        record ?? undefined,
        `2026-11-${String(18 + i).padStart(2, '0')}`,
        `2026-11-${String(19 + i).padStart(2, '0')}`,
        '2026-11-25T12:00:00Z'
      );
    }
    expect(record?.count).toBe(13);
    expect(record?.previousDueDates).toHaveLength(10);
    expect(record?.previousDueDates[0]).toBe('2026-11-20');
    expect(record?.previousDueDates[9]).toBe('2026-11-29');
  });

  it('summarizes Accept / Dismiss feedback', () => {
    const entries: InsightFeedbackEntry[] = [
      { id: '1', insightId: 'a', type: 'deadline_risk', action: 'accepted', at: 't1' },
      { id: '2', insightId: 'b', type: 'stale_task', action: 'dismissed', at: 't2' },
      { id: '3', insightId: 'c', type: 'deadline_risk', action: 'accepted', at: 't3' },
    ];
    expect(summarizeFeedback(entries)).toEqual({
      total: 3,
      byAction: { accepted: 2, dismissed: 1, snoozed: 0, edited: 0 },
    });
  });
});
