import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { WorkspaceSidebar } from './WorkspaceSidebar';

describe('WorkspaceSidebar', () => {
  const mockCounts = {
    today: 6,
    needsAttention: 4,
    upcoming: 5,
    completed: 5,
    archived: 2,
  };

  beforeEach(() => {
    localStorage.clear();
  });

  it('renders dashboard, tasks, planning, and settings without duplicate demo badges', () => {
    render(
      <MemoryRouter initialEntries={['/preview']}>
        <WorkspaceSidebar counts={mockCounts} />
      </MemoryRouter>
    );

    expect(screen.queryByText('DEMO')).not.toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: /workspace navigation/i })).toHaveClass(
      'workspace-sidebar-scrollbar'
    );
    expect(screen.getByRole('link', { name: /dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /tasks 15/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /calendar/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /analytics/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /settings/i })).toBeInTheDocument();
  });

  it('triggers new task callback when button is clicked', () => {
    const handleNewTask = vi.fn();
    render(
      <MemoryRouter initialEntries={['/preview']}>
        <WorkspaceSidebar counts={mockCounts} onNewTaskClick={handleNewTask} />
      </MemoryRouter>
    );

    const btn = screen.getByRole('button', { name: /new task/i });
    fireEvent.click(btn);
    expect(handleNewTask).toHaveBeenCalledTimes(1);
  });

  it('triggers onOpenSettings callback when Settings link is clicked', () => {
    const handleOpenSettings = vi.fn();
    render(
      <MemoryRouter initialEntries={['/preview']}>
        <WorkspaceSidebar counts={mockCounts} onOpenSettings={handleOpenSettings} />
      </MemoryRouter>
    );

    const settingsLink = screen.getByRole('link', { name: /settings/i });
    fireEvent.click(settingsLink);
    expect(handleOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('renders teams and triggers create team callback', () => {
    const handleCreateTeam = vi.fn();
    const mockTeams = [
      {
        id: 'team-alpha',
        name: 'Alpha Launch',
        leadId: 'demo-user-1',
        leadEmail: 'demo@vido.app',
        createdAt: '2026-11-01T00:00:00Z',
        members: [],
      },
      {
        id: 'team-beta',
        name: 'Beta Platform',
        leadId: 'other-user',
        leadEmail: 'other@vido.app',
        createdAt: '2026-11-02T00:00:00Z',
        members: [],
      },
    ];

    render(
      <MemoryRouter initialEntries={['/preview']}>
        <WorkspaceSidebar
          counts={mockCounts}
          user={{ id: 'demo-user-1', name: 'Demo User', email: 'demo@vido.app' }}
          teams={mockTeams}
          onCreateTeamClick={handleCreateTeam}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Teams & Shared Projects')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /alpha launch/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /beta platform/i })).toBeInTheDocument();
    expect(screen.getByText('LEAD')).toBeInTheDocument();

    const createBtn = screen.getByRole('button', { name: /^create team$/i });
    fireEvent.click(createBtn);
    expect(handleCreateTeam).toHaveBeenCalled();
  });

  it('expands task sub-navigation including Archived and toggles collapse', () => {
    render(
      <MemoryRouter initialEntries={['/preview/tasks']}>
        <WorkspaceSidebar counts={mockCounts} />
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: /all tasks 15/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /today's tasks 6/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /upcoming 5/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /needs attention 4/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /completed 5/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /archived 2/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /collapse task views/i }));
    expect(screen.queryByRole('link', { name: /archived 2/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /expand task views/i }));
    expect(screen.getByRole('link', { name: /archived 2/i })).toBeInTheDocument();
  });

  it('supports collapsing desktop rail to compact mode and persists state', () => {
    render(
      <MemoryRouter initialEntries={['/preview']}>
        <WorkspaceSidebar counts={mockCounts} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /collapse sidebar/i }));
    expect(localStorage.getItem('vido_sidebar_collapsed')).toBe('true');
    expect(screen.getByRole('button', { name: /expand sidebar/i })).toBeInTheDocument();
  });

  it('renders mobile drawer and closes on Escape', () => {
    const onCloseMobile = vi.fn();
    render(
      <MemoryRouter initialEntries={['/preview']}>
        <WorkspaceSidebar
          counts={mockCounts}
          isMobileOpen={true}
          onCloseMobile={onCloseMobile}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole('dialog', { name: /navigation menu/i })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCloseMobile).toHaveBeenCalledTimes(1);
  });

  it('renders a resizable separator handle and resizes sidebar when dragged', () => {
    const handleWidthChange = vi.fn();
    render(
      <MemoryRouter initialEntries={['/preview']}>
        <WorkspaceSidebar counts={mockCounts} onSidebarWidthChange={handleWidthChange} />
      </MemoryRouter>
    );

    const handle = screen.getByRole('separator', { name: /resize sidebar/i });
    expect(handle).toBeInTheDocument();
    expect(handle).toHaveAttribute('aria-valuenow', '256');

    fireEvent.mouseDown(handle, { clientX: 256 });
    fireEvent.mouseMove(window, { clientX: 320 });
    fireEvent.mouseUp(window);

    expect(handle).toHaveAttribute('aria-valuenow', '320');
    expect(handleWidthChange).toHaveBeenCalledWith(320);
    expect(localStorage.getItem('vido_sidebar_width')).toBe('320');

    const sidebar = screen.getByRole('complementary', { name: /workspace navigation/i });
    expect(sidebar).toHaveStyle({ width: '320px' });
  });

  it('resets sidebar width on double click and supports keyboard arrows', () => {
    localStorage.setItem('vido_sidebar_width', '360');
    render(
      <MemoryRouter initialEntries={['/preview']}>
        <WorkspaceSidebar counts={mockCounts} />
      </MemoryRouter>
    );

    const handle = screen.getByRole('separator', { name: /resize sidebar/i });
    fireEvent.doubleClick(handle);
    expect(handle).toHaveAttribute('aria-valuenow', '256');

    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(handle).toHaveAttribute('aria-valuenow', '272');

    fireEvent.keyDown(handle, { key: 'Home' });
    expect(handle).toHaveAttribute('aria-valuenow', '240');

    fireEvent.keyDown(handle, { key: 'End' });
    expect(handle).toHaveAttribute('aria-valuenow', '480');
  });
});
