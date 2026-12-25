import { useState, useEffect, useCallback } from 'react';
import type { TaskNotification } from '../data/taskNotifications';

export const NOTIFICATION_DISMISSALS_KEY = 'vido_notification_dismissals';
export const NOTIFICATION_DISMISS_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const NOTIFICATION_CHANGE_EVENT = 'vido:notifications-changed';

/** `${taskId}:${type}` -> dismissal timestamp in milliseconds. */
export type NotificationDismissals = Record<string, number>;

export function notificationKey(taskId: string, type: string): string {
  return `${taskId}:${type}`;
}

export function getNotificationDismissals(): NotificationDismissals {
  try {
    const raw = localStorage.getItem(NOTIFICATION_DISMISSALS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as NotificationDismissals;
  } catch {
    return {};
  }
}

function persistDismissals(dismissals: NotificationDismissals): void {
  try {
    localStorage.setItem(NOTIFICATION_DISMISSALS_KEY, JSON.stringify(dismissals));
  } catch {
    // Ignore storage errors (private browsing / quota).
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(NOTIFICATION_CHANGE_EVENT));
  }
}

export function dismissTaskNotification(
  taskId: string,
  type: string,
  now = Date.now()
): NotificationDismissals {
  const next = {
    ...getNotificationDismissals(),
    [notificationKey(taskId, type)]: now,
  };
  persistDismissals(next);
  return next;
}

export function clearNotificationDismissals(): void {
  persistDismissals({});
}

/**
 * Dismissing a tip suppresses that signal for its cooldown window, but
 * genuinely overdue items are never silently hidden.
 */
export function isNotificationDismissed(
  notification: Pick<TaskNotification, 'targetTaskId' | 'type' | 'timeline'>,
  dismissals: NotificationDismissals,
  now = Date.now()
): boolean {
  if (notification.timeline === 'overdue') return false;
  const dismissedAt = dismissals[notificationKey(notification.targetTaskId, notification.type)];
  if (dismissedAt === undefined || !Number.isFinite(dismissedAt)) return false;
  return now - dismissedAt < NOTIFICATION_DISMISS_COOLDOWN_MS;
}

export function useNotificationDismissals() {
  const [dismissals, setDismissals] = useState<NotificationDismissals>(getNotificationDismissals);

  useEffect(() => {
    const sync = () => setDismissals(getNotificationDismissals());
    window.addEventListener(NOTIFICATION_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(NOTIFICATION_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const dismiss = useCallback((taskId: string, type: string) => {
    setDismissals(dismissTaskNotification(taskId, type));
  }, []);

  const reset = useCallback(() => {
    clearNotificationDismissals();
  }, []);

  return { dismissals, dismiss, reset };
}
