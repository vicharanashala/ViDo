import type { SampleTask } from './sampleTasks';
import type { CalendarEvent } from './calendar';
import { resolveDueTime } from './taskDeadline';
import type { Insight } from './insight';

export type NotificationUrgency = 'critical' | 'urgent' | 'attention';
export type NotificationTimeline = 'overdue' | 'due_today' | 'due_soon' | 'later';
export type TaskNotificationType =
  | 'deadline_risk'
  | 'stale_task'
  | 'follow_up_prompt';

export interface TaskNotification extends Insight {
  scope: 'personal';
  type: TaskNotificationType;
  targetTaskId: string;
  urgency: NotificationUrgency;
  timeline: NotificationTimeline;
  confidence: number;
  readiness: 'cold';
  source: 'rule';
  suggestedAction: {
    kind: 'open_task';
    payload: { taskId: string };
  };
  status: 'active';
}

export interface TaskUrgencyAssessment {
  urgency: NotificationUrgency;
  timeline: NotificationTimeline;
  type: TaskNotificationType;
  reason: string;
}

export interface DeadlineAlignmentHint {
  tone: 'caution' | 'info';
  message: string;
}

const HOURS_PER_DAY = 24;
const DUE_SOON_HOURS = 72;
const STALE_DAYS = 5;
const HEAVY_DAY_ITEM_THRESHOLD = 4;
const BLOCKER_KEYWORD = /\b(blocked|waiting|review|pending|call|send)\b/i;

const URGENCY_RANK: Record<NotificationUrgency, number> = {
  critical: 0,
  urgent: 1,
  attention: 2,
};

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function parseLocalDate(dateStr: string): Date | null {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function formatShortDate(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  if (!date) return dateStr;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return time;
  return `${pad(h)}:${pad(m)}`;
}

function getDeadline(task: Pick<SampleTask, 'dueDate' | 'dueTime'>): Date | null {
  const date = parseLocalDate(task.dueDate);
  if (!date) return null;
  const time = resolveDueTime(task.dueTime);
  const [hours, minutes] = time.split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    hours,
    minutes,
    0,
    0
  );
}

function getSortedCheckpoints(task: SampleTask) {
  return [...(task.checkpoints ?? [])].sort(
    (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)
  );
}

function priorityLabel(priority?: SampleTask['priority']): string {
  if (!priority) return 'Task';
  return priority.charAt(0).toUpperCase() + priority.slice(1);
}

/** Classifies a task's deadline proximity relative to `now` (local time). */
export function getTaskTimeline(
  task: Pick<SampleTask, 'dueDate' | 'dueTime'>,
  now: Date
): NotificationTimeline | null {
  const deadline = getDeadline(task);
  if (!deadline) return null;
  const hoursRemaining = (deadline.getTime() - now.getTime()) / 3_600_000;
  if (hoursRemaining < 0) return 'overdue';
  if (hoursRemaining <= HOURS_PER_DAY) return 'due_today';
  if (hoursRemaining <= DUE_SOON_HOURS) return 'due_soon';
  return 'later';
}

/**
 * Deterministic Timeline x Priority urgency assessment.
 * Returns the single highest-signal notification for a task, or null when the
 * task is calm/complete. Signals are ordered: overdue > deadline > blocked > stale.
 */
export function getTaskUrgency(
  task: SampleTask,
  now: Date,
  postponementCount = 0
): TaskUrgencyAssessment | null {
  if (task.state !== 'active' || task.isArchived) return null;

  const timeline = getTaskTimeline(task, now);
  if (!timeline) return null;

  const priority = task.priority ?? 'none';
  const dueTime = formatTime(resolveDueTime(task.dueTime));
  const dueLabel = formatShortDate(task.dueDate);
  const checkpoints = getSortedCheckpoints(task);
  const noCheckpointSuffix = checkpoints.length === 0 ? ' with no checkpoint logged yet' : '';
  const postponementSuffix =
    postponementCount >= 2 ? ` Pushed back ${postponementCount} times.` : '';

  if (timeline === 'overdue') {
    return {
      urgency: 'critical',
      timeline,
      type: 'deadline_risk',
      reason: `Overdue since ${dueLabel} — reschedule or log a checkpoint?${postponementSuffix}`,
    };
  }

  if (timeline === 'due_today') {
    if (priority === 'high') {
      return {
        urgency: 'critical',
        timeline,
        type: 'deadline_risk',
        reason: `High priority, due today at ${dueTime}${noCheckpointSuffix}.${postponementSuffix}`,
      };
    }
    return {
      urgency: 'urgent',
      timeline,
      type: 'deadline_risk',
      reason: `${priorityLabel(task.priority)} due today at ${dueTime}${noCheckpointSuffix}.${postponementSuffix}`,
    };
  }

  if (timeline === 'due_soon') {
    const daysLeft = Math.ceil(
      (getDeadline(task)!.getTime() - now.getTime()) / (HOURS_PER_DAY * 3_600_000)
    );
    if (priority === 'high') {
      return {
        urgency: 'urgent',
        timeline,
        type: 'deadline_risk',
        reason: `High priority, due ${dueLabel} (${daysLeft} day${daysLeft === 1 ? '' : 's'} left)${noCheckpointSuffix}.${postponementSuffix}`,
      };
    }
    if (priority === 'medium') {
      return {
        urgency: 'attention',
        timeline,
        type: 'deadline_risk',
        reason: `Due ${dueLabel} (${daysLeft} day${daysLeft === 1 ? '' : 's'} left).${postponementSuffix}`,
      };
    }
  }

  const lastCheckpoint = checkpoints[0];
  const latestNote = lastCheckpoint?.note ?? '';
  const blockerMatch = latestNote.match(BLOCKER_KEYWORD);
  if (blockerMatch) {
    return {
      urgency: timeline === 'due_soon' && priority === 'high' ? 'urgent' : 'attention',
      timeline,
      type: 'follow_up_prompt',
      reason: `Latest note mentions "${blockerMatch[1].toLowerCase()}" — add a follow-up check?`,
    };
  }

  const referenceTimestamp = lastCheckpoint?.timestamp ?? task.createdAt;
  const referenceMs = Date.parse(referenceTimestamp);
  if (Number.isFinite(referenceMs)) {
    const daysSinceUpdate = Math.floor(
      (now.getTime() - referenceMs) / (HOURS_PER_DAY * 3_600_000)
    );
    if (daysSinceUpdate >= STALE_DAYS) {
      return {
        urgency: priority === 'high' ? 'urgent' : 'attention',
        timeline,
        type: 'stale_task',
        reason: `No update in ${daysSinceUpdate} days — still working on this, or push the date?`,
      };
    }
  }

  return null;
}

/** Overdue alerts persist and can never be dismissed or marked read. */
export function isPersistentNotification(
  notification: Pick<TaskNotification, 'timeline'>
): boolean {
  return notification.timeline === 'overdue';
}

/** Stable identity for a task-scoped notification event (never text-based). */
export function taskNotificationKey(taskId: string, type: string): string {
  return `${taskId}:${type}`;
}

const LEGACY_REMINDER_TYPE: TaskNotificationType = 'deadline_risk';

export interface LegacyTaskReminderRef {
  task: Pick<SampleTask, 'id'>;
  label: string;
}

export function reminderNotificationKey(reminder: LegacyTaskReminderRef): string {
  return taskNotificationKey(reminder.task.id, LEGACY_REMINDER_TYPE);
}

/**
 * Removes legacy reminders already represented by a Timeline & Priority insight
 * (and any duplicate legacy reminders) using stable task/type identifiers.
 */
export function deduplicateRemindersAgainstInsights<T extends LegacyTaskReminderRef>(
  reminders: T[],
  insights: Pick<TaskNotification, 'targetTaskId' | 'type'>[]
): T[] {
  const represented = new Set(
    insights.map((insight) =>
      taskNotificationKey(insight.targetTaskId, insight.type)
    )
  );
  const seen = new Set<string>();
  return reminders.filter((reminder) => {
    const key = reminderNotificationKey(reminder);
    if (represented.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Builds the shared `Insight`-shaped notification list, sorted by urgency then deadline. */
export function buildTaskNotifications(
  tasks: SampleTask[],
  now: Date,
  options?: {
    isDismissed?: (notification: TaskNotification) => boolean;
    getPostponementCount?: (taskId: string) => number;
    limit?: number;
  }
): TaskNotification[] {
  const notifications: TaskNotification[] = [];

  for (const task of tasks) {
    const assessment = getTaskUrgency(
      task,
      now,
      options?.getPostponementCount?.(task.id) ?? 0
    );
    if (!assessment) continue;

    const notification: TaskNotification = {
      id: `${task.id}:${assessment.type}`,
      scope: 'personal',
      type: assessment.type,
      targetTaskId: task.id,
      title: task.title,
      reason: assessment.reason,
      urgency: assessment.urgency,
      timeline: assessment.timeline,
      confidence: 1,
      readiness: 'cold',
      source: 'rule',
      suggestedAction: { kind: 'open_task', payload: { taskId: task.id } },
      status: 'active',
    };

    if (options?.isDismissed?.(notification)) continue;
    notifications.push(notification);
  }

  notifications.sort((a, b) => {
    const rankDiff = URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency];
    return rankDiff !== 0 ? rankDiff : a.id.localeCompare(b.id);
  });

  return options?.limit === undefined
    ? notifications
    : notifications.slice(0, options.limit);
}

/**
 * Day-one deadline alignment checks for the task creation flow.
 * Pure rules against existing tasks and calendar events; never mutates anything.
 */
export function getDeadlineAlignmentHint(input: {
  dueDate: string;
  dueTime?: string;
  startDate?: string;
  priority?: SampleTask['priority'];
  tasks?: SampleTask[];
  events?: CalendarEvent[];
}): DeadlineAlignmentHint | null {
  const { dueDate, dueTime, startDate, priority, tasks = [], events = [] } = input;
  if (!dueDate) return null;

  if (startDate && dueDate < startDate) {
    return {
      tone: 'caution',
      message: 'Deadline is before the start date — adjust one of them.',
    };
  }

  const dueDayLabel = formatShortDate(dueDate);
  const dueTasks = tasks.filter(
    (task) => task.state === 'active' && !task.isArchived && task.dueDate === dueDate
  ).length;
  const dueEvents = events.filter((event) => event.date === dueDate).length;
  const totalItems = dueTasks + dueEvents;

  if (totalItems >= HEAVY_DAY_ITEM_THRESHOLD) {
    return {
      tone: 'caution',
      message: `${dueDayLabel} already has ${totalItems} items (${dueTasks} tasks, ${dueEvents} events) — consider another day.`,
    };
  }

  if (priority === 'high' && !dueTime) {
    return {
      tone: 'info',
      message: 'High priority without a due time defaults to 11:59 PM — set an exact time?',
    };
  }

  return null;
}
