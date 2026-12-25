import { describe, it, expect, beforeEach } from 'vitest';
import {
  NOTIFICATION_DISMISS_COOLDOWN_MS,
  clearNotificationDismissals,
  dismissTaskNotification,
  getNotificationDismissals,
  isNotificationDismissed,
  notificationKey,
} from './notificationPreferences';

const NOW = 1_800_000_000_000;

describe('notificationPreferences', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists and clears dismissals', () => {
    dismissTaskNotification('task-1', 'deadline_risk', NOW);
    expect(getNotificationDismissals()).toEqual({
      [notificationKey('task-1', 'deadline_risk')]: NOW,
    });
    clearNotificationDismissals();
    expect(getNotificationDismissals()).toEqual({});
  });

  it('suppresses a dismissed signal only for its cooldown window', () => {
    dismissTaskNotification('task-1', 'stale_task', NOW);
    const notification = {
      targetTaskId: 'task-1',
      type: 'stale_task' as const,
      timeline: 'later' as const,
    };
    expect(isNotificationDismissed(notification, getNotificationDismissals(), NOW + 1_000)).toBe(true);
    expect(
      isNotificationDismissed(
        notification,
        getNotificationDismissals(),
        NOW + NOTIFICATION_DISMISS_COOLDOWN_MS + 1
      )
    ).toBe(false);
  });

  it('never suppresses an overdue deadline notification', () => {
    dismissTaskNotification('task-1', 'deadline_risk', NOW);
    expect(
      isNotificationDismissed(
        { targetTaskId: 'task-1', type: 'deadline_risk', timeline: 'overdue' },
        getNotificationDismissals(),
        NOW + 1_000
      )
    ).toBe(false);
  });

  it('ignores malformed stored data', () => {
    localStorage.setItem('vido_notification_dismissals', '["bad"]');
    expect(getNotificationDismissals()).toEqual({});
  });
});
