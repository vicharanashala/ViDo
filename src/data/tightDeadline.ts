/**
 * Pure rules for spotting tight deadlines: tasks whose remaining free time,
 * after calendar events and other commitments, barely covers the work left.
 *
 * Only tasks with an explicit "Time needed" note are checked. The separate
 * "Estimated: N min" note written by Converse is a duration that begins at the
 * task's due time, so it marks busy time here and never triggers an alert.
 */
import type { CalendarEvent } from './calendar';
import type { SampleTask } from './sampleTasks';
import { addDaysToDateStr, resolveDueTime, toDateStr } from './taskDeadline';

export type TightDeadlineLevel = 'tight' | 'short';

export interface TightDeadline {
  task: SampleTask;
  /** Changes when the deadline, time needed, or level changes, so a dismissed alert can return. */
  slotKey: string;
  level: TightDeadlineLevel;
  neededMinutes: number;
  freeMinutes: number;
}

interface Interval {
  start: number;
  end: number;
}

const DAY_MINUTES = 24 * 60;
/** On days after today, time before 07:00 is not counted as free. */
const DAY_START_MINUTES = 7 * 60;
const DEFAULT_BUSY_MINUTES = 30;
const LOOKAHEAD_DAYS = 7;
const MIN_BUFFER_MINUTES = 15;
const BUFFER_RATIO = 0.25;

const TIME_NEEDED_PATTERN =
  /Time needed:\s*(?:(\d{1,3})\s*h(?:ours?|rs?)?\b)?\s*(?:(\d{1,4})\s*m(?:in(?:ute)?s?)?\b)?/i;

export function formatTimeNeededNote(minutes: number): string {
  return `Time needed: ${minutes} min`;
}

/** Reads "Time needed: 90 min", "2h", or "1h 30m" from a task description. */
export function parseTimeNeeded(description?: string): number | null {
  const match = description?.match(TIME_NEEDED_PATTERN);
  if (!match) return null;
  const minutes = Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0);
  return minutes > 0 ? minutes : null;
}

export function formatMinutes(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

function toMinutes(time?: string): number | null {
  const match = time?.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return minutes < DAY_MINUTES ? minutes : null;
}

function isOpen(task: SampleTask): boolean {
  return task.state === 'active' && !task.isArchived;
}

function busyIntervals(date: string, target: SampleTask, tasks: SampleTask[], events: CalendarEvent[]): Interval[] {
  const busy: Interval[] = [];
  for (const event of events) {
    // An event linked to this task is time already reserved for doing it.
    if (event.date !== date || event.linkedTaskId === target.id) continue;
    const start = toMinutes(event.time);
    if (start === null) continue;
    const end = toMinutes(event.endTime);
    busy.push({ start, end: end !== null && end > start ? end : start + DEFAULT_BUSY_MINUTES });
  }
  for (const task of tasks) {
    if (task.id === target.id || !isOpen(task) || task.dueDate !== date) continue;
    // Tasks with a time needed are counted as competing work, not as a fixed slot.
    if (parseTimeNeeded(task.description) !== null) continue;
    const start = toMinutes(task.dueTime);
    // An end-of-day time is the "no time chosen" default, not an appointment.
    if (start === null || task.dueTime === '23:59') continue;
    const estimate = task.description?.match(/Estimated:\s*(\d+)\s*min/i);
    busy.push({ start, end: start + (estimate ? Number(estimate[1]) : DEFAULT_BUSY_MINUTES) });
  }
  return busy.sort((a, b) => a.start - b.start);
}

/** Minutes in [from, to) not covered by the sorted intervals; overlaps are counted once. */
function freeWithin(from: number, to: number, busy: Interval[]): number {
  let cursor = from;
  let free = 0;
  for (const { start, end } of busy) {
    if (start >= to) break;
    if (start > cursor) free += start - cursor;
    cursor = Math.max(cursor, end);
  }
  return free + Math.max(0, to - cursor);
}

function assessTask(task: SampleTask, tasks: SampleTask[], events: CalendarEvent[], now: Date): TightDeadline | null {
  if (!isOpen(task)) return null;
  const neededMinutes = parseTimeNeeded(task.description);
  if (neededMinutes === null) return null;

  const today = toDateStr(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const dueMinutes = toMinutes(resolveDueTime(task.dueTime));
  if (dueMinutes === null || task.dueDate < today || task.dueDate > addDaysToDateStr(today, LOOKAHEAD_DAYS)) return null;
  if (task.dueDate === today && dueMinutes <= nowMinutes) return null;

  let freeMinutes = 0;
  for (let date = today; date <= task.dueDate; date = addDaysToDateStr(date, 1)) {
    const from = date === today ? nowMinutes : DAY_START_MINUTES;
    const to = date === task.dueDate ? dueMinutes : DAY_MINUTES;
    if (to > from) freeMinutes += freeWithin(from, to, busyIntervals(date, task, tasks, events));
  }

  // Other timed work due no later than this task has to fit in the same free time.
  const dueKey = `${task.dueDate} ${resolveDueTime(task.dueTime)}`;
  const nowKey = `${today} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  for (const other of tasks) {
    if (other.id === task.id || !isOpen(other)) continue;
    const otherKey = `${other.dueDate} ${resolveDueTime(other.dueTime)}`;
    if (otherKey <= nowKey || otherKey > dueKey) continue;
    freeMinutes -= parseTimeNeeded(other.description) ?? 0;
  }
  freeMinutes = Math.max(0, freeMinutes);

  const buffer = Math.max(MIN_BUFFER_MINUTES, neededMinutes * BUFFER_RATIO);
  if (freeMinutes >= neededMinutes + buffer) return null;
  const level: TightDeadlineLevel = freeMinutes < neededMinutes ? 'short' : 'tight';
  return {
    task,
    slotKey: `${task.id}:${dueKey}:${neededMinutes}:${level}`,
    level,
    neededMinutes,
    freeMinutes,
  };
}

/** The tight deadline with the least slack that has not been dismissed. */
export function findTightDeadline(
  tasks: SampleTask[],
  events: CalendarEvent[],
  now: Date,
  dismissedKeys: ReadonlySet<string>,
): TightDeadline | null {
  let worst: TightDeadline | null = null;
  for (const task of tasks) {
    const found = assessTask(task, tasks, events, now);
    if (!found || dismissedKeys.has(found.slotKey)) continue;
    if (!worst || found.freeMinutes - found.neededMinutes < worst.freeMinutes - worst.neededMinutes) worst = found;
  }
  return worst;
}
