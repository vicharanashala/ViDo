import { describe, it, expect, beforeEach } from 'vitest';
import { resolveClientStateScope } from './clientStateScope';
import {
  NOTIFICATION_DISMISS_COOLDOWN_MS,
  clearNotificationDismissals,
  dismissTaskNotification,
  getNotificationDismissals,
  getNotificationDismissalsKey,
  isNotificationDismissed,
  notificationKey,
} from './notificationPreferences';

const NOW = 1_800_000_000_000;
const PREVIEW = resolveClientStateScope({ isPreview: true })!;
const USER_A = resolveClientStateScope({ isPreview: false, userId: 'account-a' })!;
const USER_B = resolveClientStateScope({ isPreview: false, userId: 'account-b' })!;

describe('notificationPreferences', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists and clears dismissals', () => {
    dismissTaskNotification(PREVIEW, 'task-1', 'deadline_risk', { now: NOW });
    expect(getNotificationDismissals(PREVIEW)).toEqual({
      [notificationKey('task-1', 'deadline_risk')]: NOW,
    });
    clearNotificationDismissals(PREVIEW);
    expect(getNotificationDismissals(PREVIEW)).toEqual({});
  });

  it('suppresses a dismissed signal only for its cooldown window', () => {
    dismissTaskNotification(PREVIEW, 'task-1', 'stale_task', { now: NOW });
    const notification = {
      targetTaskId: 'task-1',
      type: 'stale_task' as const,
      timeline: 'later' as const,
    };
    expect(isNotificationDismissed(notification, getNotificationDismissals(PREVIEW), NOW + 1_000)).toBe(true);
    expect(
      isNotificationDismissed(
        notification,
        getNotificationDismissals(PREVIEW),
        NOW + NOTIFICATION_DISMISS_COOLDOWN_MS + 1
      )
    ).toBe(false);
  });

  it('never suppresses an overdue deadline notification', () => {
    dismissTaskNotification(PREVIEW, 'task-1', 'deadline_risk', { now: NOW });
    expect(
      isNotificationDismissed(
        { targetTaskId: 'task-1', type: 'deadline_risk', timeline: 'overdue' },
        getNotificationDismissals(PREVIEW),
        NOW + 1_000
      )
    ).toBe(false);
  });

  it('ignores malformed stored data', () => {
    localStorage.setItem(getNotificationDismissalsKey(PREVIEW)!, '["bad"]');
    expect(getNotificationDismissals(PREVIEW)).toEqual({});
  });

  it('does not write or read persisted state without an initialized scope', () => {
    dismissTaskNotification(null, 'task-1', 'deadline_risk', { now: NOW });
    expect(getNotificationDismissals(null)).toEqual({});
    expect(localStorage.length).toBe(0);
  });

  it('isolates dismissals across preview and distinct accounts', () => {
    dismissTaskNotification(PREVIEW, 'task-1', 'deadline_risk', { now: NOW });
    dismissTaskNotification(USER_A, 'task-2', 'deadline_risk', { now: NOW });

    expect(getNotificationDismissals(PREVIEW)).toEqual({
      'task-1:deadline_risk': NOW,
    });
    expect(getNotificationDismissals(USER_A)).toEqual({
      'task-2:deadline_risk': NOW,
    });
    expect(getNotificationDismissals(USER_B)).toEqual({});
    expect(getNotificationDismissalsKey(PREVIEW)).toBe(
      'vido:preview:notification_dismissals'
    );
    expect(getNotificationDismissalsKey(USER_A)).toBe(
      'vido:user:account-a:notification_dismissals'
    );
  });

  it('makes dismissal idempotent and refuses persistent overdue alerts', () => {
    dismissTaskNotification(USER_A, 'task-1', 'deadline_risk', { now: NOW });
    dismissTaskNotification(USER_A, 'task-1', 'deadline_risk', { now: NOW + 1_000 });
    expect(getNotificationDismissals(USER_A)).toEqual({
      'task-1:deadline_risk': NOW,
    });

    dismissTaskNotification(USER_A, 'task-3', 'deadline_risk', {
      now: NOW,
      timeline: 'overdue',
    });
    expect(getNotificationDismissals(USER_A)['task-3:deadline_risk']).toBeUndefined();
  });
});
