import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { useAuth } from '../auth';
import { fetchUserTasks } from '../../lib/taskStore';
import {
  getNotificationDismissals,
  getNotificationDismissalsKey,
} from '../../lib/notificationPreferences';
import {
  getInsightFeedback,
  getFeedbackStorageKey,
} from '../../lib/intelligenceSignals';
import {
  getUrgencyNotificationsEnabled,
  getUrgencyNotificationsStorageKey,
} from '../../lib/pluginPreferences';
import { resolveClientStateScope } from '../../lib/clientStateScope';
import { WorkspaceLayout } from './WorkspaceLayout';
import type { SampleTask } from '../../data/sampleTasks';

vi.mock('../auth', () => ({ useAuth: vi.fn() }));
vi.mock('../../lib/taskStore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/taskStore')>();
  return {
    ...actual,
    createUserTask: vi.fn(),
    deleteUserTask: vi.fn(),
    fetchPendingDeletions: vi.fn(async () => []),
    fetchUserTasks: vi.fn(),
    restoreUserTask: vi.fn(),
    updateUserTask: vi.fn(),
  };
});
vi.mock('../../lib/calendarStore', () => ({
  createCalendarEvent: vi.fn(),
  deleteCalendarEvent: vi.fn(),
  subscribeCalendarEvents: vi.fn(() => () => {}),
}));
vi.mock('../../lib/settingsStore', () => ({
  subscribePlanningTargets: vi.fn(() => () => {}),
  updatePlanningTargets: vi.fn(),
}));
vi.mock('../../lib/categoryStore', () => ({
  createUserCategory: vi.fn(),
  deleteUserCategory: vi.fn(),
  subscribeUserCategories: vi.fn(() => () => {}),
}));
vi.mock('../../lib/notificationStore', () => ({
  fetchUserNotifications: vi.fn(async () => ({ items: [], unreadCount: 0 })),
  createUserNotification: vi.fn(),
  setUserNotificationRead: vi.fn(),
  markAllUserNotificationsRead: vi.fn(),
  deleteUserNotification: vi.fn(),
  clearAllUserNotifications: vi.fn(),
  subscribeNotificationUpdates: vi.fn(() => () => {}),
}));

const mockUseAuth = vi.mocked(useAuth);
const PREVIEW = resolveClientStateScope({ isPreview: true })!;
const USER_A = resolveClientStateScope({ isPreview: false, userId: 'account-a' })!;
const USER_B = resolveClientStateScope({ isPreview: false, userId: 'account-b' })!;

const previewTasks: SampleTask[] = [
  {
    id: 'overdue-1',
    title: 'Submit overdue report',
    dueDate: '2026-11-15',
    dueTime: '17:00',
    priority: 'high',
    state: 'active',
    category: 'work',
    createdAt: '2026-11-01T09:00:00Z',
  },
  {
    id: 'due-today-1',
    title: 'Review today brief',
    dueDate: '2026-11-17',
    dueTime: '17:00',
    priority: 'high',
    state: 'active',
    category: 'work',
    createdAt: '2026-11-10T09:00:00Z',
  },
];

function setAuthUser(uid: string | null) {
  mockUseAuth.mockReturnValue({
    user: uid
      ? { uid, displayName: 'Test User', email: `${uid}@vido.app`, photoURL: null }
      : null,
    loading: false,
    authMode: 'emulator',
    signInWithGoogle: async () => {},
    signOut: async () => {},
  });
}

function renderLayout(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/preview/*" element={<WorkspaceLayout isPreview />} />
        <Route path="/workspace/*" element={<WorkspaceLayout />} />
      </Routes>
    </MemoryRouter>
  );
}

function openBell() {
  fireEvent.click(screen.getByRole('button', { name: /notifications:/i }));
  return within(screen.getByTestId('notification-dropdown'));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 17, 11, 0));
  localStorage.clear();
  setAuthUser(null);
  vi.mocked(fetchUserTasks).mockResolvedValue(previewTasks);
  localStorage.setItem('vido.previewTasks', JSON.stringify(previewTasks));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Notification system architectural fixes', () => {
  it('shows one notification per task when both reminder systems could overlap', () => {
    renderLayout('/preview/today');
    const bell = openBell();

    expect(bell.getByText('Timeline & Priority')).toBeInTheDocument();
    expect(bell.queryByText('Task reminders')).not.toBeInTheDocument();
    const openTaskButtons = bell.getAllByRole('button', { name: /open task/i });
    expect(screen.getByTestId('notification-badge')).toHaveTextContent(
      String(openTaskButtons.length)
    );
  });

  it('keeps overdue alerts persistent and records dismissal feedback only once', () => {
    renderLayout('/preview/today');
    const bell = openBell();

    expect(bell.getByText('Submit overdue report')).toBeInTheDocument();
    expect(bell.getByText('Review today brief')).toBeInTheDocument();

    fireEvent.click(bell.getByRole('button', { name: /mark all read/i }));
    const dismissedFeedback = getInsightFeedback(PREVIEW).filter(
      (entry) => entry.action === 'dismissed'
    );
    expect(dismissedFeedback).toHaveLength(1);
    expect(dismissedFeedback[0].insightId).toBe('due-today-1:deadline_risk');
    expect(screen.getByTestId('notification-badge')).toHaveTextContent('1');
    expect(screen.getByTestId('notification-dropdown')).toHaveTextContent(
      'Submit overdue report'
    );
    expect(screen.getByTestId('notification-dropdown')).not.toHaveTextContent(
      'Review today brief'
    );
    expect(
      within(screen.getByTestId('notification-dropdown')).queryByRole('button', {
        name: /mark all read/i,
      })
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByTestId('notification-dropdown')).queryByRole('button', {
        name: /clear all/i,
      })
    ).not.toBeInTheDocument();
  });

  it('isolates dismissals, feedback, and plugin settings between preview and authenticated accounts', async () => {
    let unmount: () => void;
    ({ unmount } = renderLayout('/preview/today'));
    let bell = openBell();
    fireEvent.click(bell.getAllByRole('button', { name: /dismiss/i })[0]);
    expect(Object.keys(getNotificationDismissals(PREVIEW))).toHaveLength(1);
    expect(getNotificationDismissals(USER_A)).toEqual({});

    // Toggle the plugin in preview settings; authenticated settings stay untouched.
    unmount();
    ({ unmount } = renderLayout('/preview/settings'));
    fireEvent.click(screen.getByRole('tab', { name: /preferences/i }));
    const toggle = screen.getByRole('switch', { name: /enable urgency notifications plugin/i });
    fireEvent.click(toggle);
    expect(getUrgencyNotificationsEnabled(PREVIEW)).toBe(false);
    expect(getUrgencyNotificationsEnabled(USER_A)).toBe(true);
    expect(getUrgencyNotificationsEnabled(USER_B)).toBe(true);

    // Account A has its own independent state.
    unmount();
    setAuthUser('account-a');
    ({ unmount } = renderLayout('/workspace/today'));
    await act(async () => {
      await Promise.resolve();
    });
    expect(getNotificationDismissals(USER_A)).toEqual({});
    expect(getInsightFeedback(USER_A)).toEqual([]);
    expect(getUrgencyNotificationsEnabled(USER_A)).toBe(true);
    bell = openBell();
    fireEvent.click(bell.getAllByRole('button', { name: /dismiss/i })[0]);
    expect(Object.keys(getNotificationDismissals(USER_A))).toHaveLength(1);
    expect(getNotificationDismissals(PREVIEW)['due-today-1:deadline_risk']).toBeDefined();
    expect(getNotificationDismissals(USER_B)).toEqual({});

    // Account B does not see Account A's state.
    unmount();
    setAuthUser('account-b');
    ({ unmount } = renderLayout('/workspace/today'));
    await act(async () => {
      await Promise.resolve();
    });
    expect(getNotificationDismissals(USER_B)).toEqual({});
    expect(getUrgencyNotificationsEnabled(USER_B)).toBe(true);
    bell = openBell();
    expect(bell.getByText('Review today brief')).toBeInTheDocument();
    fireEvent.click(bell.getAllByRole('button', { name: /dismiss/i })[0]);
    expect(Object.keys(getNotificationDismissals(USER_B))).toHaveLength(1);

    // Switching back to Account A restores its own persisted state.
    unmount();
    setAuthUser('account-a');
    ({ unmount } = renderLayout('/workspace/today'));
    await act(async () => {
      await Promise.resolve();
    });
    expect(Object.keys(getNotificationDismissals(USER_A))).toHaveLength(1);
    expect(getNotificationDismissals(USER_A)['due-today-1:deadline_risk']).toBeDefined();
    expect(getNotificationDismissals(USER_B)['overdue-1:deadline_risk']).toBeUndefined();
    expect(localStorage.getItem(getNotificationDismissalsKey(PREVIEW)!)).toBeTruthy();
    expect(localStorage.getItem(getFeedbackStorageKey(USER_A)!)).toBeTruthy();
    expect(localStorage.getItem(getUrgencyNotificationsStorageKey(USER_B)!)).toBeNull();
    unmount();
  });

  it('never accesses authenticated storage before auth initializes', () => {
    setAuthUser(null);
    renderLayout('/workspace/today');
    expect(localStorage.getItem(getNotificationDismissalsKey(USER_A)!)).toBeNull();
    expect(localStorage.getItem(getUrgencyNotificationsStorageKey(USER_A)!)).toBeNull();
  });

  it('recalculates urgency automatically on the existing timer tick without editing tasks', async () => {
    vi.setSystemTime(new Date(2026, 10, 17, 11, 0));
    setAuthUser('account-a');

    // Drive the existing 15s reminderTick interval directly (happy-dom timers
    // are not intercepted by fake timers outside the global scope).
    const tickCallbacks: Array<() => void> = [];
    vi.spyOn(window, 'setInterval').mockImplementation(((
      cb: () => void,
      ms?: number
    ) => {
      if (ms === 15_000) tickCallbacks.push(cb);
      return 1 as unknown as ReturnType<typeof window.setInterval>;
    }) as typeof window.setInterval);
    const clearIntervalSpy = vi
      .spyOn(window, 'clearInterval')
      .mockImplementation(() => {});

    const { unmount } = renderLayout('/workspace/today');
    await act(async () => {
      await Promise.resolve();
    });
    expect(tickCallbacks).toHaveLength(1);
    let bell = openBell();
    expect(bell.getByText(/High priority, due today at 17:00/)).toBeInTheDocument();

    await act(async () => {
      vi.setSystemTime(new Date(2026, 10, 17, 18, 0)); // past the 17:00 deadline
      tickCallbacks[0]();
      await Promise.resolve();
    });

    bell = within(screen.getByTestId('notification-dropdown'));
    expect(bell.getByText(/Overdue since 17 Nov/)).toBeInTheDocument();
    expect(bell.queryByText(/High priority, due today/)).not.toBeInTheDocument();
    // Both fixture tasks are now overdue, each represented exactly once.
    expect(bell.getAllByRole('button', { name: /open task/i })).toHaveLength(2);
    expect(getInsightFeedback(USER_A)).toEqual([]);

    // Repeated ticks do not duplicate notifications or feedback.
    await act(async () => {
      vi.setSystemTime(new Date(2026, 10, 17, 18, 1));
      tickCallbacks[0]();
      await Promise.resolve();
    });
    expect(
      within(screen.getByTestId('notification-dropdown')).getAllByRole('button', {
        name: /open task/i,
      })
    ).toHaveLength(2);
    expect(getInsightFeedback(USER_A)).toEqual([]);

    unmount();
    expect(clearIntervalSpy).toHaveBeenCalledWith(1);
  });
});
