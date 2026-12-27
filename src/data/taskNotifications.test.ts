import { describe, it, expect } from 'vitest';
import type { SampleTask } from './sampleTasks';
import {
  buildTaskNotifications,
  deduplicateRemindersAgainstInsights,
  getDeadlineAlignmentHint,
  getTaskTimeline,
  getTaskUrgency,
  isPersistentNotification,
  reminderNotificationKey,
  taskNotificationKey,
} from './taskNotifications';

const NOW = new Date(2026, 10, 17, 12, 0); // Tuesday 17 Nov 2026, 12:00

function makeTask(overrides: Partial<SampleTask> = {}): SampleTask {
  return {
    id: 'task-1',
    title: 'Review quarterly report',
    dueDate: '2026-11-17',
    priority: 'medium',
    state: 'active',
    category: 'work',
    createdAt: '2026-11-10T09:00:00Z',
    ...overrides,
  };
}

describe('getTaskTimeline', () => {
  it('classifies a past deadline as overdue', () => {
    expect(getTaskTimeline(makeTask({ dueDate: '2026-11-16' }), NOW)).toBe('overdue');
  });

  it('uses end of day (23:59) when dueTime is omitted', () => {
    expect(getTaskTimeline(makeTask({ dueDate: '2026-11-17' }), NOW)).toBe('due_today');
  });

  it('treats exactly 24 hours as due_today and 72 hours as due_soon', () => {
    expect(
      getTaskTimeline(makeTask({ dueDate: '2026-11-18', dueTime: '12:00' }), NOW)
    ).toBe('due_today');
    expect(
      getTaskTimeline(makeTask({ dueDate: '2026-11-20', dueTime: '12:00' }), NOW)
    ).toBe('due_soon');
    expect(
      getTaskTimeline(makeTask({ dueDate: '2026-11-20', dueTime: '12:01' }), NOW)
    ).toBe('later');
  });

  it('returns null for an invalid due date', () => {
    expect(getTaskTimeline(makeTask({ dueDate: 'not-a-date' }), NOW)).toBeNull();
  });
});

describe('getTaskUrgency', () => {
  it('marks any overdue active task as critical', () => {
    const result = getTaskUrgency(makeTask({ dueDate: '2026-11-15', priority: 'low' }), NOW);
    expect(result?.urgency).toBe('critical');
    expect(result?.timeline).toBe('overdue');
    expect(result?.reason).toMatch(/Overdue since 15 Nov/);
  });

  it('marks high priority due today with no checkpoints as critical', () => {
    const result = getTaskUrgency(
      makeTask({ dueDate: '2026-11-17', dueTime: '17:00', priority: 'high' }),
      NOW
    );
    expect(result?.urgency).toBe('critical');
    expect(result?.reason).toContain('High priority, due today at 17:00');
    expect(result?.reason).toContain('no checkpoint logged yet');
  });

  it('marks medium priority due today as urgent without an exact time', () => {
    const result = getTaskUrgency(makeTask({ dueDate: '2026-11-17', priority: 'medium' }), NOW);
    expect(result?.urgency).toBe('urgent');
    expect(result?.reason).toContain('due today at 23:59');
  });

  it('applies the timeline x priority matrix for due_soon tasks', () => {
    const recent = { createdAt: '2026-11-16T09:00:00Z' };
    const high = getTaskUrgency(
      makeTask({ dueDate: '2026-11-19', priority: 'high', ...recent }),
      NOW
    );
    const medium = getTaskUrgency(
      makeTask({ dueDate: '2026-11-19', priority: 'medium', ...recent }),
      NOW
    );
    const low = getTaskUrgency(
      makeTask({ dueDate: '2026-11-19', priority: 'low', ...recent }),
      NOW
    );

    expect(high?.urgency).toBe('urgent');
    expect(medium?.urgency).toBe('attention');
    expect(low).toBeNull();
  });

  it('detects stale active tasks with no recent checkpoint', () => {
    const result = getTaskUrgency(
      makeTask({
        dueDate: '2026-12-01',
        priority: 'low',
        createdAt: '2026-11-01T09:00:00Z',
      }),
      NOW
    );
    expect(result?.type).toBe('stale_task');
    expect(result?.urgency).toBe('attention');
    expect(result?.reason).toMatch(/No update in 1[56] days/);
  });

  it('detects blocker keywords in the latest checkpoint note', () => {
    const result = getTaskUrgency(
      makeTask({
        dueDate: '2026-12-01',
        priority: 'low',
        checkpoints: [
          {
            id: 'cp-1',
            timestamp: '2026-11-16T10:00:00Z',
            note: 'Waiting on finance approval',
          },
        ],
      }),
      NOW
    );
    expect(result?.type).toBe('follow_up_prompt');
    expect(result?.reason).toContain('"waiting"');
  });

  it('ignores completed and archived tasks', () => {
    expect(getTaskUrgency(makeTask({ state: 'completed' }), NOW)).toBeNull();
    expect(getTaskUrgency(makeTask({ isArchived: true }), NOW)).toBeNull();
  });
});

describe('buildTaskNotifications', () => {
  it('sorts by urgency and supports dismissal and limits', () => {
    const tasks = [
      makeTask({ id: 'later-medium', dueDate: '2026-11-19', priority: 'medium' }),
      makeTask({ id: 'today-medium', dueDate: '2026-11-17', priority: 'medium' }),
      makeTask({ id: 'overdue', dueDate: '2026-11-15', priority: 'low' }),
      makeTask({ id: 'today-high', dueDate: '2026-11-17', dueTime: '17:00', priority: 'high' }),
    ];

    const all = buildTaskNotifications(tasks, NOW);
    expect(all.map((n) => n.urgency)).toEqual(['critical', 'critical', 'urgent', 'attention']);
    expect(all[0].scope).toBe('personal');
    expect(all[0].source).toBe('rule');
    expect(all[0].readiness).toBe('cold');
    expect(all[0].suggestedAction).toEqual({
      kind: 'open_task',
      payload: { taskId: 'overdue' },
    });

    const dismissed = buildTaskNotifications(tasks, NOW, {
      isDismissed: (n) => n.targetTaskId === 'today-high',
      limit: 2,
    });
    expect(dismissed.map((n) => n.targetTaskId)).toEqual(['overdue', 'today-medium']);
  });

  it('explains repeated postponements without inflating urgency', () => {
    const tasks = [
      makeTask({ id: 'pushed', dueDate: '2026-11-17', dueTime: '17:00', priority: 'high' }),
    ];
    const [notification] = buildTaskNotifications(tasks, NOW, {
      getPostponementCount: (taskId) => (taskId === 'pushed' ? 3 : 0),
    });
    expect(notification.reason).toContain('Pushed back 3 times.');
    expect(notification.readiness).toBe('cold');
    expect(notification.source).toBe('rule');
  });
});

describe('getDeadlineAlignmentHint', () => {
  it('warns when deadline precedes the start date', () => {
    expect(
      getDeadlineAlignmentHint({ dueDate: '2026-11-16', startDate: '2026-11-18' })
    ).toEqual({
      tone: 'caution',
      message: 'Deadline is before the start date — adjust one of them.',
    });
  });

  it('warns when the chosen day is already crowded', () => {
    const tasks = [
      makeTask({ id: 'a', dueDate: '2026-11-20' }),
      makeTask({ id: 'b', dueDate: '2026-11-20' }),
    ];
    const events = [
      { id: 'e1', title: 'Standup', date: '2026-11-20', source: 'calendar' as const },
      { id: 'e2', title: 'Review', date: '2026-11-20', source: 'calendar' as const },
    ];
    const hint = getDeadlineAlignmentHint({ dueDate: '2026-11-20', tasks, events });
    expect(hint?.tone).toBe('caution');
    expect(hint?.message).toContain('4 items (2 tasks, 2 events)');
  });

  it('hints that high priority without a time defaults to 23:59', () => {
    const hint = getDeadlineAlignmentHint({ dueDate: '2026-11-20', priority: 'high' });
    expect(hint?.tone).toBe('info');
    expect(hint?.message).toContain('11:59 PM');
  });

  it('returns null for a calm selection', () => {
    expect(getDeadlineAlignmentHint({ dueDate: '2026-11-20', priority: 'low' })).toBeNull();
  });
});

describe('notification identity and deduplication', () => {
  it('marks overdue insights as persistent and other timelines as dismissible', () => {
    expect(isPersistentNotification({ timeline: 'overdue' })).toBe(true);
    expect(isPersistentNotification({ timeline: 'due_today' })).toBe(false);
    expect(isPersistentNotification({ timeline: 'due_soon' })).toBe(false);
    expect(isPersistentNotification({ timeline: 'later' })).toBe(false);
  });

  it('deduplicates legacy reminders using stable task and type identities', () => {
    const tasks = [
      makeTask({ id: 'task-1', dueDate: '2026-11-17', priority: 'high' }),
      makeTask({ id: 'task-2', dueDate: '2026-11-17', priority: 'low' }),
    ];
    const insights = buildTaskNotifications(tasks, NOW);
    expect(insights.map((i) => i.id)).toEqual([
      'task-1:deadline_risk',
      'task-2:deadline_risk',
    ]);

    const reminders = [
      { task: tasks[0], label: 'Needs attention' },
      { task: tasks[1], label: 'Due today' },
      { task: tasks[0], label: 'Due today' },
    ];
    expect(
      deduplicateRemindersAgainstInsights(reminders, insights).map((r) => r.task.id)
    ).toEqual([]);
    expect(taskNotificationKey('task-1', 'deadline_risk')).toBe('task-1:deadline_risk');
    expect(reminderNotificationKey(reminders[0])).toBe('task-1:deadline_risk');
  });

  it('keeps unrelated legacy reminders when no matching insight exists', () => {
    const other = makeTask({ id: 'task-3', dueDate: '2026-11-17' });
    const insights = buildTaskNotifications([makeTask({ id: 'task-1' })], NOW);
    expect(
      deduplicateRemindersAgainstInsights(
        [{ task: other, label: 'Due today' }],
        insights
      )
    ).toHaveLength(1);
  });
});
