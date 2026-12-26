import { describe, expect, it } from 'vitest';
import { SAMPLE_TASKS, type SampleTask } from './sampleTasks';
import { findSimilarTaskPair, getTitleSimilarity } from './similarTasks';

const NONE = new Set<string>();

function task(id: string, title: string, overrides: Partial<SampleTask> = {}): SampleTask {
  return {
    id,
    title,
    dueDate: '2026-11-17',
    dueTime: '23:59',
    state: 'active',
    category: 'work',
    createdAt: '2026-11-16T09:00:00Z',
    ...overrides,
  };
}

describe('getTitleSimilarity', () => {
  it.each([
    ['Pay rent', '  pay RENT! '],
    ['Renew vehicle registration', 'Vehicle registration renewal'],
    ['Dentist chekup', 'Dentist checkup'],
    ['Review Q4 Budget', 'Review Q4 Budget & Resource Allocations'],
    ['Submit the report', 'Submit reports'],
    ['बिजली का बिल', 'बिजली का बिल'],
  ])('matches "%s" and "%s"', (a, b) => {
    expect(getTitleSimilarity(a, b)).toBeGreaterThan(0);
    expect(getTitleSimilarity(b, a)).toBe(getTitleSimilarity(a, b));
  });

  it.each([
    ['Week 1 report', 'Week 2 report'],
    ['Prepare the Q3 budget summary slides', 'Prepare the Q4 budget summary slides'],
    ['Buy milk', 'Buy eggs'],
    ['Submit maths homework', 'Submit physics homework'],
    ['Call Alex', 'Call Alan'],
    ['Report', 'Report sick leave'],
    ['!!!', '???'],
  ])('keeps "%s" and "%s" apart', (a, b) => {
    expect(getTitleSimilarity(a, b)).toBe(0);
  });
});

describe('findSimilarTaskPair', () => {
  it('finds similar tasks and prefers the closest match', () => {
    const tasks = [
      task('a', 'Review budget'),
      task('b', 'Review Q4 budget'),
      task('c', 'Renew passport'),
      task('d', 'Passport renewal', { dueDate: '2026-11-20' }),
    ];
    expect(findSimilarTaskPair(tasks, NONE)).toMatchObject({ first: { id: 'c' }, second: { id: 'd' }, score: 1 });
  });

  it('ignores completed, archived, repeating, and far-apart tasks', () => {
    const base = task('a', 'Renew passport');
    const others: Partial<SampleTask>[] = [
      { state: 'completed' },
      { isArchived: true },
      { description: 'Repeats: weekly' },
      { dueDate: '2026-11-25' },
      { dueDate: 'invalid' },
    ];
    for (const other of others) {
      expect(findSimilarTaskPair([base, task('b', 'Renew passport', other)], NONE)).toBeNull();
    }
    expect(findSimilarTaskPair([base, task('b', 'Renew passport', { dueDate: '2026-11-24' })], NONE)).not.toBeNull();
  });

  it('ignores routines and the same title booked at two chosen times', () => {
    const gym = ['17', '18', '19'].map((day) => task(day, 'Gym', { dueDate: `2026-11-${day}` }));
    expect(findSimilarTaskPair(gym, NONE)).toBeNull();
    const medicine = [task('am', 'Take medicine', { dueTime: '08:00' }), task('pm', 'Take medicine', { dueTime: '20:00' })];
    expect(findSimilarTaskPair(medicine, NONE)).toBeNull();
  });

  it('remembers kept pairs in either order until a title changes', () => {
    const a = task('a', 'Renew passport');
    const b = task('b', 'Passport renewal');
    const kept = new Set([findSimilarTaskPair([a, b], NONE)!.pairKey]);
    expect(findSimilarTaskPair([b, a], kept)).toBeNull();
    expect(findSimilarTaskPair([a, { ...b, title: 'Renew passport online' }], kept)).not.toBeNull();
  });

  it('does not flag the preview sample tasks', () => {
    expect(findSimilarTaskPair(SAMPLE_TASKS, NONE)).toBeNull();
  });
});
