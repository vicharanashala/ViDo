import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { WorkspaceTopBar } from './WorkspaceTopBar';

describe('WorkspaceTopBar', () => {
  it('renders brand, unified Tasks dropdown covering all task aspects, and live search', () => {
    const handleFocus = vi.fn();
    const handleSearchChange = vi.fn();
    const handlePriorityChange = vi.fn();
    const handleNewTask = vi.fn();
    render(
      <MemoryRouter>
        <WorkspaceTopBar
          searchQuery="budget"
          onSearchChange={handleSearchChange}
          onSearchFocus={handleFocus}
          onPriorityFilterChange={handlePriorityChange}
          onNewTaskClick={handleNewTask}
          counts={{
            total: 12,
            today: 4,
            needsAttention: 2,
            upcoming: 6,
            completed: 5,
            archived: 3,
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('ViDo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /calendar/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /analytics/i })).toBeInTheDocument();

    // Open unified Tasks dropdown and confirm all task views, priorities, and create action
    fireEvent.click(screen.getByRole('button', { name: /^tasks/i }));
    expect(screen.getByRole('menuitem', { name: /all tasks/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /today's work/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /needs attention/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /upcoming/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /completed/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /archived/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /create new task/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('menuitemradio', { name: /^high$/i }));
    expect(handlePriorityChange).toHaveBeenCalledWith('high');

    const searchInput = screen.getByLabelText(/search tasks/i);
    fireEvent.focus(searchInput);
    expect(handleFocus).toHaveBeenCalledTimes(1);

    fireEvent.change(searchInput, { target: { value: 'invoice' } });
    expect(handleSearchChange).toHaveBeenCalledWith('invoice');

    fireEvent.click(screen.getByRole('button', { name: /clear search/i }));
    expect(handleSearchChange).toHaveBeenCalledWith('');
  });

  it('focuses search input on Ctrl+K', () => {
    render(
      <MemoryRouter>
        <WorkspaceTopBar />
      </MemoryRouter>
    );

    const searchInput = screen.getByLabelText(/search tasks/i);
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(searchInput).toHaveFocus();
  });

  it('opens priority filter menu and selects a priority option', () => {
    const handlePriorityChange = vi.fn();
    render(
      <MemoryRouter>
        <WorkspaceTopBar priorityFilter="all" onPriorityFilterChange={handlePriorityChange} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /filter tasks by priority/i }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: /^high$/i }));
    expect(handlePriorityChange).toHaveBeenCalledWith('high');
  });

  it('opens teams dropdown and triggers create team', () => {
    const onCreateTeamClick = vi.fn();
    render(
      <MemoryRouter>
        <WorkspaceTopBar
          teams={[
            {
              id: 't1',
              name: 'Alpha Launch',
              leadId: 'demo-user-uid',
              leadEmail: 'demo@vido.app',
              createdAt: '2026-11-01T00:00:00Z',
              members: [],
            },
          ]}
          onCreateTeamClick={onCreateTeamClick}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /^teams$/i }));
    expect(screen.getByRole('menuitem', { name: /alpha launch/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('menuitem', { name: /create team/i }));
    expect(onCreateTeamClick).toHaveBeenCalledTimes(1);
  });

  it('opens user profile menu with Settings and Theme Lab', () => {
    const onOpenSettings = vi.fn();
    render(
      <MemoryRouter>
        <WorkspaceTopBar onOpenSettings={onOpenSettings} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /account menu for demo user/i }));
    expect(screen.getByRole('menuitem', { name: /theme lab/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('menuitem', { name: /settings/i }));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('renders notification bell and settings breadcrumb mode', () => {
    const mockInvites = [
      {
        id: 'invite-1',
        teamId: 'team-1',
        teamName: 'Beta Launch',
        inviterId: 'lead-1',
        inviterName: 'Sarah Chen',
        inviterEmail: 'sarah@vido.app',
        inviteeEmail: 'alex@vido.app',
        status: 'pending' as const,
        createdAt: '2026-11-18T10:00:00Z',
      },
    ];

    const { rerender } = render(
      <MemoryRouter>
        <WorkspaceTopBar
          invitations={mockInvites}
          onRespondInvitation={vi.fn().mockResolvedValue(undefined)}
          currentDate="Friday, 25 Dec 2026"
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Friday, 25 Dec 2026')).toBeInTheDocument();
    expect(screen.getByTestId('notification-badge')).toHaveTextContent('1');

    rerender(
      <MemoryRouter initialEntries={['/workspace/settings']}>
        <WorkspaceTopBar basePath="/workspace" isSettings={true} />
      </MemoryRouter>
    );
    expect(screen.getByText('Settings')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to dashboard/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/search tasks/i)).not.toBeInTheDocument();
  });
});
