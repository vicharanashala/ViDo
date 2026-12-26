import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { WorkspaceTopBar } from './WorkspaceTopBar';
import { HomeView } from './views/HomeView';
import { TaskCreateModal } from './TaskCreateModal';
import type { TaskNotification } from '../../data/taskNotifications';

const sampleInsight: TaskNotification = {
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
};

describe('Urgency notifications UI', () => {
  it('passes insights and handlers through WorkspaceTopBar to the notification bell', () => {
    const onOpenTask = vi.fn();
    const onDismissNotification = vi.fn();

    render(
      <MemoryRouter initialEntries={['/preview']}>
        <WorkspaceTopBar
          isPreview
          basePath="/preview"
          invitations={[]}
          insights={[sampleInsight]}
          onOpenTask={onOpenTask}
          onDismissNotification={onDismissNotification}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /1 alerts/i }));
    expect(screen.getByText('Review quarterly report')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }));
    expect(onDismissNotification).toHaveBeenCalledWith(sampleInsight);
  });

  it('shows top focus picks on the dashboard, opens the task, and records feedback', () => {
    const onOpenTask = vi.fn();
    const onInsightAction = vi.fn();
    render(
      <HomeView
        insights={[sampleInsight]}
        onOpenTask={onOpenTask}
        onInsightAction={onInsightAction}
        onTaskClick={vi.fn()}
      />
    );

    expect(screen.getByText('Top focus picks')).toBeInTheDocument();
    expect(screen.getByText('Review quarterly report')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /review quarterly report/i }));
    expect(onInsightAction).toHaveBeenCalledWith(sampleInsight, 'accepted');
    expect(onOpenTask).toHaveBeenCalledWith('task-1');
  });

  it('keeps the calm fallback tip when there are no insights', () => {
    render(<HomeView insights={[]} onTaskClick={vi.fn()} />);

    expect(screen.getByText('One thing at a time.')).toBeInTheDocument();
    expect(screen.queryByText('Top focus picks')).not.toBeInTheDocument();
  });

  it('shows a deadline alignment hint in the create task modal', () => {
    render(
      <TaskCreateModal
        isOpen
        onClose={vi.fn()}
        now={new Date(2026, 10, 17, 12, 0)}
        initialDueDate="2026-11-20"
        events={[
          { id: 'e1', title: 'Standup', date: '2026-11-20', source: 'calendar' },
          { id: 'e2', title: 'Review', date: '2026-11-20', source: 'calendar' },
          { id: 'e3', title: 'Sync', date: '2026-11-20', source: 'calendar' },
          { id: 'e4', title: 'Workshop', date: '2026-11-20', source: 'calendar' },
        ]}
      />
    );

    expect(screen.getByTestId('deadline-alignment-hint')).toHaveTextContent(
      /20 Nov already has 4 items \(0 tasks, 4 events\)/
    );
  });
});
