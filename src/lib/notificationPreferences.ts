import { useState, useEffect, useCallback } from 'react';
import type { TaskNotification, NotificationTimeline } from '../data/taskNotifications';
import {
  scopedChangeEvent,
  scopedStorageKey,
  type ClientStateScope,
} from './clientStateScope';

export const NOTIFICATION_DISMISSALS_KEY = 'notification_dismissals';
export const NOTIFICATION_DISMISS_COOLDOWN_MS = 24 * 60 * 60 * 1000;

/** `${taskId}:${type}` -> dismissal timestamp in milliseconds. */
export type NotificationDismissals = Record<string, number>;

export function notificationKey(taskId: string, type: string): string {
  return `${taskId}:${type}`;
}

export function getNotificationDismissalsKey(
  scope: ClientStateScope | null
): string | null {
  return scopedStorageKey(scope, NOTIFICATION_DISMISSALS_KEY);
}

export function getNotificationDismissals(
  scope: ClientStateScope | null
): NotificationDismissals {
  const key = getNotificationDismissalsKey(scope);
  if (!key) return {};
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as NotificationDismissals;
  } catch {
    return {};
  }
}

function persistDismissals(
  scope: ClientStateScope | null,
  dismissals: NotificationDismissals
): void {
  const key = getNotificationDismissalsKey(scope);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(dismissals));
  } catch {
    // Ignore storage errors (private browsing / quota).
  }
  const eventName = scopedChangeEvent(scope, 'notifications');
  if (eventName && typeof window !== 'undefined') {
    window.dispatchEvent(new Event(eventName));
  }
}

/**
 * Dismissing a tip suppresses that signal for its cooldown window. Persistent
 * overdue alerts are never dismissed, and repeated dismissals are idempotent.
 */
export function dismissTaskNotification(
  scope: ClientStateScope | null,
  taskId: string,
  type: string,
  options: { now?: number; timeline?: NotificationTimeline } = {}
): NotificationDismissals {
  const current = getNotificationDismissals(scope);
  if (options.timeline === 'overdue') return current;
  const key = notificationKey(taskId, type);
  const now = options.now ?? Date.now();
  const dismissedAt = current[key];
  if (
    typeof dismissedAt === 'number' &&
    Number.isFinite(dismissedAt) &&
    now - dismissedAt < NOTIFICATION_DISMISS_COOLDOWN_MS
  ) {
    return current;
  }
  const next = { ...current, [key]: now };
  persistDismissals(scope, next);
  return next;
}

export function clearNotificationDismissals(scope: ClientStateScope | null): void {
  persistDismissals(scope, {});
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

export function useNotificationDismissals(scope: ClientStateScope | null) {
  const [dismissals, setDismissals] = useState<NotificationDismissals>(() =>
    getNotificationDismissals(scope)
  );

  useEffect(() => {
    setDismissals(getNotificationDismissals(scope));
    const eventName = scopedChangeEvent(scope, 'notifications');
    const storageKey = getNotificationDismissalsKey(scope);
    if (!eventName || !storageKey) return;
    const sync = () => setDismissals(getNotificationDismissals(scope));
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey) sync();
    };
    window.addEventListener(eventName, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(eventName, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, [scope]);

  const dismiss = useCallback(
    (taskId: string, type: string, timeline?: NotificationTimeline) => {
      setDismissals(dismissTaskNotification(scope, taskId, type, { timeline }));
    },
    [scope]
  );

  const reset = useCallback(() => {
    clearNotificationDismissals(scope);
  }, [scope]);

  return { dismissals, dismiss, reset };
}
