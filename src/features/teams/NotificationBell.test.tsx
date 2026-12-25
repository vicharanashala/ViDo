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
});

