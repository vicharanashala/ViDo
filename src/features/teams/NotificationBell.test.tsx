import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { NotificationBell } from './NotificationBell';
import { TeamInvitation } from './types';
import type { TaskNotification } from '../../data/taskNotifications';

const sampleInsights: TaskNotification[] = [
  {
    id: 'task-1:deadline_risk',
    scope: 'personal',
    type: 'deadline_risk',
    targetTaskId: 'task-1',
    title: 'Review quarterly report',
    reason: 'High priority, due today at 17:00 with no checkpoint logged yet.',
    urgency: 'critical',
    timeline: 'due_today',
    confidence: 1,
    readiness: 'cold',
    source: 'rule',
    suggestedAction: { kind: 'open_task', payload: { taskId: 'task-1' } },
    status: 'active',
  },
];

const overdueInsight: TaskNotification = {
  ...sampleInsights[0],
  id: 'task-overdue:deadline_risk',
  targetTaskId: 'task-overdue',
  title: 'Submit tax form',
  reason: 'Overdue since 15 Nov — reschedule or log a checkpoint?',
  urgency: 'critical',
  timeline: 'overdue',
};

const sampleInvitations: TeamInvitation[] = [
  {
    id: 'invite-1',
    teamId: 'team-1',
    teamName: 'Mobile MVP',
    inviterId: 'user-1',
    inviterName: 'Sarah Chen',
    inviterEmail: 'sarah@vido.app',
    inviteeEmail: 'alex@vido.app',
    status: 'pending',
    createdAt: '2026-11-18T10:00:00Z',
  },
];

describe('NotificationBell', () => {
  it('shows a Converse booking and later edit as separate task activity entries', () => {
    render(<NotificationBell invitations={[]} onRespond={vi.fn()} activity={[
      { title: 'Call Alex', action: 'Edited', at: '2026-12-23T11:00:00Z' },
      { title: 'Call team', action: 'Created in Converse', at: '2026-12-23T10:00:00Z' },
    ]} />);
    fireEvent.click(screen.getByRole('button', { name: /2 task updates/i }));
    expect(screen.getByText(/Created in Converse.*Call team/)).toBeVisible();
    expect(screen.getByText(/Edited.*Call Alex/)).toBeVisible();
  });

  it('opens a task reminder and updates the badge when the reminder clears', () => {
    const task = { id: 'walk', category: 'personal', createdAt: '2026-12-23', title: 'Morning walk', dueDate: '2026-12-23', priority: 'medium', state: 'active' } as const;
    const props = { invitations: sampleInvitations, onRespond: vi.fn(), onOpenReminder: vi.fn() };
    const { rerender } = render(<NotificationBell {...props} reminders={[{ task, label: 'Due today' }]} />);
    expect(screen.getByTestId('notification-badge')).toHaveTextContent('2');
    fireEvent.click(screen.getByRole('button', { name: /notifications/i }));
    fireEvent.click(screen.getByRole('button', { name: /morning walk/i }));
    expect(props.onOpenReminder).toHaveBeenCalledWith(task);
    rerender(<NotificationBell {...props} reminders={[]} />);
    expect(screen.getByTestId('notification-badge')).toHaveTextContent('1');
  });

  it('renders bell button and badge with pending count', () => {
    render(<NotificationBell invitations={sampleInvitations} onRespond={vi.fn()} />);

    expect(screen.getByRole('button', { name: /notifications/i })).toBeInTheDocument();
    expect(screen.getByTestId('notification-badge')).toHaveTextContent('1');
  });

  it('does not render count badge when invitations are empty', () => {
    render(<NotificationBell invitations={[]} onRespond={vi.fn()} />);

    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();
  });

  it('opens dropdown on click showing invitation details', () => {
    render(<NotificationBell invitations={sampleInvitations} onRespond={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /notifications/i }));

    expect(screen.getByTestId('notification-dropdown')).toBeInTheDocument();
    expect(screen.getByText('Mobile MVP')).toBeInTheDocument();
    expect(screen.getByText(/Sarah Chen/)).toBeInTheDocument();
  });

  it('calls onRespond with true when Accept is clicked', async () => {
    const handleRespond = vi.fn().mockResolvedValue(undefined);
    render(<NotificationBell invitations={sampleInvitations} onRespond={handleRespond} />);

    fireEvent.click(screen.getByRole('button', { name: /notifications/i }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /accept/i }));
    });

    expect(handleRespond).toHaveBeenCalledWith('invite-1', true);
  });

  it('calls onRespond with false when Reject is clicked', async () => {
    const handleRespond = vi.fn().mockResolvedValue(undefined);
    render(<NotificationBell invitations={sampleInvitations} onRespond={handleRespond} />);

    fireEvent.click(screen.getByRole('button', { name: /notifications/i }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /reject/i }));
    });

    expect(handleRespond).toHaveBeenCalledWith('invite-1', false);
  });

  it('marks all notifications as read, clears activity and reminders, and preserves pending invitations', () => {
    const task = { id: 'walk', category: 'personal', createdAt: '2026-12-23', title: 'Morning walk', dueDate: '2026-12-23', priority: 'medium', state: 'active' } as const;
    const onClearActivity = vi.fn();
    render(
      <NotificationBell
        invitations={sampleInvitations}
        onRespond={vi.fn()}
        onClearActivity={onClearActivity}
        reminders={[{ task, label: 'Due today' }]}
        activity={[{ title: 'Call team', action: 'Created', at: '2026-12-23T10:00:00Z' }]}
      />
    );

    expect(screen.getByTestId('notification-badge')).toHaveTextContent('3');
    fireEvent.click(screen.getByRole('button', { name: /notifications/i }));
    fireEvent.click(screen.getByRole('button', { name: /mark all read/i }));

    expect(onClearActivity).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();
    expect(screen.queryByText(/Created.*Call team/)).not.toBeInTheDocument();
    expect(screen.queryByText('Morning walk')).not.toBeInTheDocument();
    expect(screen.getByText('Mobile MVP')).toBeVisible();
    expect(screen.getByRole('button', { name: /accept/i })).toBeVisible();
  });

  it('dismisses an individual reminder and clears only task activity', () => {
    const taskA = { id: 'a', category: 'personal', createdAt: '2026-12-23', title: 'Pay rent', dueDate: '2026-12-23', priority: 'high', state: 'active' } as const;
    const taskB = { id: 'b', category: 'personal', createdAt: '2026-12-23', title: 'Buy milk', dueDate: '2026-12-23', priority: 'low', state: 'active' } as const;
    const onClearActivity = vi.fn();

    render(
      <NotificationBell
        invitations={[]}
        onRespond={vi.fn()}
        onClearActivity={onClearActivity}
        reminders={[
          { task: taskA, label: 'Due today' },
          { task: taskB, label: 'Due today' },
        ]}
        activity={[{ title: 'Call team', action: 'Created', at: '2026-12-23T10:00:00Z' }]}
      />
    );

    expect(screen.getByTestId('notification-badge')).toHaveTextContent('3');
    fireEvent.click(screen.getByRole('button', { name: /notifications/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /dismiss reminder/i })[0]);

    expect(screen.getByTestId('notification-badge')).toHaveTextContent('2');
    expect(screen.queryByText('Pay rent')).not.toBeInTheDocument();
    expect(screen.getByText('Buy milk')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: /^clear$/i }));
    expect(onClearActivity).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('notification-badge')).toHaveTextContent('1');
    expect(screen.queryByText(/Created.*Call team/)).not.toBeInTheDocument();
  });

  it('persists dismissed reminders across remounts when storageKey is provided', () => {
    const storageKey = 'test.notifications.read';
    localStorage.removeItem(storageKey);
    const task = { id: 'walk', category: 'personal', createdAt: '2026-12-23', title: 'Morning walk', dueDate: '2026-12-23', priority: 'medium', state: 'active' } as const;

    const { unmount } = render(
      <NotificationBell
        storageKey={storageKey}
        invitations={[]}
        onRespond={vi.fn()}
        reminders={[{ task, label: 'Due today' }]}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /notifications/i }));
    fireEvent.click(screen.getByRole('button', { name: /mark all read/i }));
    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();
    unmount();

    render(
      <NotificationBell
        storageKey={storageKey}
        invitations={[]}
        onRespond={vi.fn()}
        reminders={[{ task, label: 'Due today' }]}
      />
    );

    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();
    localStorage.removeItem(storageKey);
  });

  it('shows badge again when a new notification arrives after marking all read', () => {
    const inv2: TeamInvitation = { ...sampleInvitations[0], id: 'invite-2', teamName: 'Launch Ops' };
    const { rerender } = render(<NotificationBell invitations={sampleInvitations} onRespond={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /notifications/i }));
    fireEvent.click(screen.getByRole('button', { name: /mark all read/i }));
    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();

    rerender(<NotificationBell invitations={[...sampleInvitations, inv2]} onRespond={vi.fn()} />);
    expect(screen.getByTestId('notification-badge')).toHaveTextContent('1');
  });

  it('lets the user remove just one notification while keeping the other', () => {
    const onDeleteActivity = vi.fn();
    render(
      <NotificationBell
        invitations={[]}
        onRespond={vi.fn()}
        onDeleteActivity={onDeleteActivity}
        activity={[
          { id: 'n-1', title: 'Morning walk', action: 'Created', at: '2026-12-24T10:00:00Z', isRead: false },
          { id: 'n-2', title: 'Call mom', action: 'Edited', at: '2026-12-24T10:05:00Z', isRead: false },
        ]}
      />,
    );

    expect(screen.getByTestId('notification-badge')).toHaveTextContent('2');
    fireEvent.click(screen.getByRole('button', { name: /notifications/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /remove notification/i })[0]);

    expect(onDeleteActivity).toHaveBeenCalledWith('n-1');
    expect(screen.getByText(/Edited.*Call mom/)).toBeVisible();
  });

  it('supports Unread tab filtering and per-item mark read toggle', () => {
    const onToggleActivityRead = vi.fn();
    render(
      <NotificationBell
        invitations={[]}
        onRespond={vi.fn()}
        onToggleActivityRead={onToggleActivityRead}
        activity={[
          { id: 'n-1', title: 'Old item', action: 'Completed', at: '2026-12-24T09:00:00Z', isRead: true },
          { id: 'n-2', title: 'New item', action: 'Created', at: '2026-12-24T10:00:00Z', isRead: false },
        ]}
      />,
    );

    expect(screen.getByTestId('notification-badge')).toHaveTextContent('1');
    fireEvent.click(screen.getByRole('button', { name: /notifications/i }));
    fireEvent.click(screen.getByRole('button', { name: /^unread/i }));

    expect(screen.getByText(/Created.*New item/)).toBeVisible();
    expect(screen.queryByText(/Completed.*Old item/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /mark as read/i }));
    expect(onToggleActivityRead).toHaveBeenCalledWith('n-2', true);
  });

  it('shows task insights alongside invitations with a combined badge count', () => {
    render(
      <NotificationBell
        invitations={sampleInvitations}
        onRespond={vi.fn()}
        insights={sampleInsights}
        onOpenTask={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: /2 alerts/i })).toBeInTheDocument();
    expect(screen.getByTestId('notification-badge')).toHaveTextContent('2');

    fireEvent.click(screen.getByRole('button', { name: /2 alerts/i }));

    expect(screen.getByText('Timeline & Priority')).toBeInTheDocument();
    expect(screen.getByText('Review quarterly report')).toBeInTheDocument();
    expect(screen.getByText(/High priority, due today at 17:00/)).toBeInTheDocument();
    expect(screen.getByText('Critical')).toBeInTheDocument();
    expect(screen.getByText('Team Invitations')).toBeInTheDocument();
    expect(screen.getByText('Mobile MVP')).toBeInTheDocument();
  });

  it('opens the task and dismisses an insight when their actions are clicked', () => {
    const onOpenTask = vi.fn();
    const onDismissNotification = vi.fn();
    render(
      <NotificationBell
        invitations={[]}
        onRespond={vi.fn()}
        insights={sampleInsights}
        onOpenTask={onOpenTask}
        onDismissNotification={onDismissNotification}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /1 alerts/i }));
    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }));
    expect(onDismissNotification).toHaveBeenCalledWith(sampleInsights[0]);

    fireEvent.click(screen.getByRole('button', { name: /open task/i }));
    expect(onOpenTask).toHaveBeenCalledWith('task-1');
    expect(screen.queryByTestId('notification-dropdown')).not.toBeInTheDocument();
  });

  it('preserves the invitation-only aria label when no insights are present', () => {
    render(<NotificationBell invitations={[]} onRespond={vi.fn()} insights={[]} />);

    expect(
      screen.getByRole('button', { name: 'Notifications: 0 pending invitations' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /notifications/i }));
    expect(screen.getByText('Nothing needs attention')).toBeInTheDocument();
  });

  it('counts a due-today task once when both insights and legacy reminders include it', () => {
    const task = {
      id: 'task-1',
      category: 'work',
      createdAt: '2026-11-10T09:00:00Z',
      title: 'Review quarterly report',
      dueDate: '2026-11-17',
      priority: 'high',
      state: 'active',
    } as const;
    render(
      <NotificationBell
        invitations={[]}
        onRespond={vi.fn()}
        insights={sampleInsights}
        reminders={[{ task, label: 'Due today' }]}
        onOpenReminder={vi.fn()}
      />
    );

    expect(screen.getByTestId('notification-badge')).toHaveTextContent('1');
    fireEvent.click(screen.getByRole('button', { name: /1 alerts/i }));
    expect(screen.getAllByText('Review quarterly report')).toHaveLength(1);
    expect(screen.queryByText('Task reminders')).not.toBeInTheDocument();
  });

  it('preserves legacy task reminders when urgency insights are disabled', () => {
    const task = {
      id: 'task-1',
      category: 'work',
      createdAt: '2026-11-10T09:00:00Z',
      title: 'Review quarterly report',
      dueDate: '2026-11-17',
      priority: 'high',
      state: 'active',
    } as const;
    render(
      <NotificationBell
        invitations={[]}
        onRespond={vi.fn()}
        insights={[]}
        reminders={[{ task, label: 'Due today' }]}
      />
    );

    expect(screen.getByTestId('notification-badge')).toHaveTextContent('1');
    fireEvent.click(screen.getByRole('button', { name: /notifications/i }));
    expect(screen.getByText('Task reminders')).toBeInTheDocument();
    expect(screen.getByText('Review quarterly report')).toBeInTheDocument();
  });

  it('never offers Dismiss for an overdue alert and keeps it visible', () => {
    const onDismissNotification = vi.fn();
    render(
      <NotificationBell
        invitations={[]}
        onRespond={vi.fn()}
        insights={[overdueInsight]}
        onDismissNotification={onDismissNotification}
      />
    );

    expect(screen.getByTestId('notification-badge')).toHaveTextContent('1');
    fireEvent.click(screen.getByRole('button', { name: /1 alerts/i }));
    expect(screen.getByText('Submit tax form')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /dismiss/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /mark all read/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /clear all/i })).not.toBeInTheDocument();
    expect(onDismissNotification).not.toHaveBeenCalled();
  });

  it('skips persistent overdue alerts during Mark all read and Clear all', () => {
    const onDismissNotification = vi.fn();
    const props = {
      invitations: [],
      onRespond: vi.fn(),
      onDismissNotification,
      insights: [overdueInsight, sampleInsights[0]],
    };
    const { rerender } = render(<NotificationBell {...props} />);

    expect(screen.getByTestId('notification-badge')).toHaveTextContent('2');
    fireEvent.click(screen.getByRole('button', { name: /2 alerts/i }));
    fireEvent.click(screen.getByRole('button', { name: /mark all read/i }));
    expect(onDismissNotification).toHaveBeenCalledTimes(1);
    expect(onDismissNotification).toHaveBeenCalledWith(sampleInsights[0]);

    // Simulate the dismissible insight leaving state; the overdue alert persists.
    rerender(<NotificationBell {...props} insights={[overdueInsight]} />);
    expect(screen.getByTestId('notification-badge')).toHaveTextContent('1');
    expect(screen.queryByRole('button', { name: /mark all read/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /clear all/i })).not.toBeInTheDocument();
    expect(onDismissNotification).toHaveBeenCalledTimes(1);
  });

  it('does not dismiss overdue alerts when Clear all removes dismissible notifications', () => {
    const onDismissNotification = vi.fn();
    render(
      <NotificationBell
        invitations={[]}
        onRespond={vi.fn()}
        onDismissNotification={onDismissNotification}
        insights={[overdueInsight, sampleInsights[0]]}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /2 alerts/i }));
    fireEvent.click(screen.getByRole('button', { name: /clear all/i }));
    expect(onDismissNotification).toHaveBeenCalledTimes(1);
    expect(onDismissNotification).toHaveBeenCalledWith(sampleInsights[0]);
  });
});

