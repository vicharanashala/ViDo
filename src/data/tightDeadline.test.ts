import { describe, expect, it } from 'vitest';
import type { CalendarEvent } from './calendar';
import type { SampleTask } from './sampleTasks';
import { findTightDeadline, formatMinutes, formatTimeNeededNote, parseTimeNeeded } from './tightDeadline';

const NOW = new Date(2026, 10, 17, 12, 0);
const NONE = new Set<string>();

function task(overrides: Partial<SampleTask> = {}): SampleTask {
  return {
    id: 'report',
    title: 'Report',
    description: 'Time needed: 120 min',
    dueDate: '2026-11-17',
    dueTime: '16:00',
    state: 'active',
    category: 'work',
    createdAt: '2026-11-16T09:00:00Z',
    ...overrides,
  };
}

function event(time: string, endTime: string, overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return { id: `e-${time}`, title: 'Meeting', date: '2026-11-17', time, endTime, source: 'calendar', ...overrides };
}

describe('time needed notes', () => {
  it('reads the saved note and hand-typed forms', () => {
    expect(parseTimeNeeded(`Slides · ${formatTimeNeededNote(90)}`)).toBe(90);
    expect(parseTimeNeeded('time needed: 2h')).toBe(120);
    expect(parseTimeNeeded('Time needed: 1h 30m')).toBe(90);
    expect(parseTimeNeeded('Time needed: 2 hours')).toBe(120);
  });

  it('ignores missing or empty notes and Converse estimates', () => {
    expect(parseTimeNeeded(undefined)).toBeNull();
    expect(parseTimeNeeded('Time needed: soon')).toBeNull();
    expect(parseTimeNeeded('Time needed: 0 min')).toBeNull();
    expect(parseTimeNeeded('Estimated: 60 min')).toBeNull();
  });

  it('formats durations', () => {
    expect([formatMinutes(0), formatMinutes(45), formatMinutes(120), formatMinutes(90)]).toEqual(['0m', '45m', '2h', '1h 30m']);
  });
});

describe('findTightDeadline', () => {
  it('stays quiet when there is comfortable free time', () => {
    expect(findTightDeadline([task()], [], NOW, NONE)).toBeNull();
  });

  it('flags a task whose free time falls short after events', () => {
    expect(findTightDeadline([task()], [event('13:00', '15:30')], NOW, NONE)).toMatchObject({
      level: 'short',
      neededMinutes: 120,
      freeMinutes: 90,
    });
  });

  it('flags barely enough time as tight, and stops exactly at the buffer', () => {
    expect(findTightDeadline([task({ dueTime: '14:29' })], [], NOW, NONE)).toMatchObject({ level: 'tight', freeMinutes: 149 });
    expect(findTightDeadline([task({ dueTime: '14:30' })], [], NOW, NONE)).toBeNull();
  });

  it('counts overlapping events once and ignores time outside now to the deadline', () => {
    const events = [event('11:00', '12:30'), event('13:00', '15:00'), event('14:00', '15:00', { id: 'overlap' }), event('15:30', '18:00')];
    expect(findTightDeadline([task()], events, NOW, NONE)?.freeMinutes).toBe(60);
  });

  it('does not count time reserved for the task itself as busy', () => {
    expect(findTightDeadline([task()], [event('13:00', '15:30', { linkedTaskId: 'report' })], NOW, NONE)).toBeNull();
  });

  it('counts timed tasks as busy, using their estimate when present', () => {
    const gym = task({ id: 'gym', description: 'Estimated: 120 min', dueTime: '13:00' });
    expect(findTightDeadline([task(), gym], [], NOW, NONE)).toMatchObject({ task: { id: 'report' }, freeMinutes: 120 });
  });

  it('shares free time with other work due earlier but not later', () => {
    const earlier = task({ id: 'earlier', dueTime: '15:00', description: 'Time needed: 60 min' });
    const later = task({ id: 'later', dueTime: '20:00', description: 'Time needed: 60 min' });
    expect(findTightDeadline([task({ description: 'Time needed: 170 min' }), earlier], [], NOW, NONE)?.freeMinutes).toBe(180);
    expect(findTightDeadline([task(), later], [], NOW, NONE)).toBeNull();
  });

  it('skips completed, archived, overdue and unestimated tasks', () => {
    const tasks = [
      task({ id: 'done', state: 'completed', dueTime: '12:30' }),
      task({ id: 'archived', isArchived: true, dueTime: '12:30' }),
      task({ id: 'overdue', dueTime: '11:00' }),
      task({ id: 'yesterday', dueDate: '2026-11-16' }),
      task({ id: 'no-note', description: undefined, dueTime: '12:20' }),
    ];
    expect(findTightDeadline(tasks, [], NOW, NONE)).toBeNull();
  });

  it('counts later days from 07:00 and uses end of day when no time is set', () => {
    const late = new Date(2026, 10, 17, 23, 0);
    expect(findTightDeadline([task({ dueDate: '2026-11-18', dueTime: '08:00' })], [], late, NONE)?.freeMinutes).toBe(120);
    expect(findTightDeadline([task({ dueTime: undefined })], [], late, NONE)?.freeMinutes).toBe(59);
  });

  it('picks the least slack first, and returns after dismissal only when it worsens', () => {
    const urgent = task({ id: 'urgent', dueTime: '12:30' });
    const milder = task({ dueTime: '16:15', description: 'Time needed: 110 min' });
    const first = findTightDeadline([milder, urgent], [], NOW, NONE)!;
    expect(first.task.id).toBe('urgent');
    expect(findTightDeadline([urgent], [], NOW, new Set([first.slotKey]))).toBeNull();

    const tight = findTightDeadline([task({ dueTime: '14:20' })], [], NOW, NONE)!;
    const dismissed = new Set([tight.slotKey]);
    expect(findTightDeadline([task({ dueTime: '14:20' })], [], new Date(2026, 10, 17, 12, 10), dismissed)).toBeNull();
    expect(findTightDeadline([task({ dueTime: '14:20' })], [], new Date(2026, 10, 17, 12, 30), dismissed)?.level).toBe('short');
  });
});
