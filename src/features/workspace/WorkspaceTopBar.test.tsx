import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { WorkspaceTopBar } from './WorkspaceTopBar';

describe('WorkspaceTopBar', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders workspace label, search placeholder, preview badge, and avatar trigger', () => {
    const handleFocus = vi.fn();
    render(
      <MemoryRouter>
        <WorkspaceTopBar
          onSearchFocus={handleFocus}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Workspace')).toBeInTheDocument();
    expect(screen.getByText('Interactive Preview')).toBeInTheDocument();

    // Circular avatar trigger with initials "DU"
    const avatarBtn = screen.getByRole('button', { name: /user profile menu/i });
    expect(avatarBtn).toBeInTheDocument();
    expect(avatarBtn).toHaveTextContent('DU');

    const searchInput = screen.getByLabelText(/search tasks/i);
    fireEvent.focus(searchInput);
    expect(handleFocus).toHaveBeenCalledTimes(1);
  });

  it('renders GitHub-style sidebar toggle button and triggers onToggleSidebar', () => {
    const handleToggle = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <WorkspaceTopBar isSidebarCollapsed={false} onToggleSidebar={handleToggle} />
      </MemoryRouter>
    );

    const toggleBtn = screen.getByRole('button', { name: /collapse sidebar/i });
    expect(toggleBtn).toBeInTheDocument();
    fireEvent.click(toggleBtn);
    expect(handleToggle).toHaveBeenCalledTimes(1);

    rerender(
      <MemoryRouter>
        <WorkspaceTopBar isSidebarCollapsed={true} onToggleSidebar={handleToggle} />
      </MemoryRouter>
    );

    expect(screen.getByRole('button', { name: /expand sidebar/i })).toBeInTheDocument();
  });

  it('toggles profile dropdown menu on avatar click with user details and actions', () => {
    const handleSignOut = vi.fn();
    const handleOpenSettings = vi.fn();

    render(
      <MemoryRouter>
        <WorkspaceTopBar
          onSignOut={handleSignOut}
          onOpenSettings={handleOpenSettings}
        />
      </MemoryRouter>
    );

    const avatarBtn = screen.getByRole('button', { name: /user profile menu/i });
    expect(screen.queryByRole('menu', { name: /user profile options/i })).not.toBeInTheDocument();

    // Click to open dropdown
    fireEvent.click(avatarBtn);

    const menu = screen.getByRole('menu', { name: /user profile options/i });
    expect(menu).toBeInTheDocument();
    expect(screen.getByText('Demo User')).toBeInTheDocument();
    expect(screen.getByText('Personal Workspace')).toBeInTheDocument();
    expect(screen.getByText('Atmosphere & Theme')).toBeInTheDocument();

    // Verify theme buttons exist
    expect(screen.getByTitle('Switch theme to Day')).toBeInTheDocument();
    expect(screen.getByTitle('Switch theme to Dusk')).toBeInTheDocument();
    expect(screen.getByTitle('Switch theme to Night')).toBeInTheDocument();
    expect(screen.getByTitle('Switch theme to Auto')).toBeInTheDocument();

    // Click Day theme
    fireEvent.click(screen.getByTitle('Switch theme to Day'));
    expect(localStorage.getItem('vido_theme_mode')).toBe('light');

    // Verify links
    const settingsLink = screen.getByRole('menuitem', { name: /workspace settings/i });
    expect(settingsLink).toBeInTheDocument();
    fireEvent.click(settingsLink);
    expect(handleOpenSettings).toHaveBeenCalledTimes(1);

    // Reopen menu to verify sign out
    fireEvent.click(avatarBtn);
    const signOutBtn = screen.getByRole('menuitem', { name: /sign out/i });
    fireEvent.click(signOutBtn);
    expect(handleSignOut).toHaveBeenCalledTimes(1);
  });

  it('dismisses dropdown when Escape key is pressed or clicked outside', () => {
    render(
      <MemoryRouter>
        <WorkspaceTopBar />
      </MemoryRouter>
    );

    const avatarBtn = screen.getByRole('button', { name: /user profile menu/i });
    fireEvent.click(avatarBtn);
    expect(screen.getByRole('menu', { name: /user profile options/i })).toBeInTheDocument();

    // Escape key closes menu
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu', { name: /user profile options/i })).not.toBeInTheDocument();

    // Click outside closes menu
    fireEvent.click(avatarBtn);
    expect(screen.getByRole('menu', { name: /user profile options/i })).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu', { name: /user profile options/i })).not.toBeInTheDocument();
  });

  it('renders notification bell with pending team invitations and allows responding', () => {
    const handleRespond = vi.fn().mockResolvedValue(undefined);
    const mockInvites = [
      {
        id: 'invite-topbar-1',
        teamId: 'team-topbar',
        teamName: 'Beta Launch',
        inviterId: 'lead-1',
        inviterName: 'Sarah Chen',
        inviterEmail: 'sarah@vido.app',
        inviteeEmail: 'alex@vido.app',
        status: 'pending' as const,
        createdAt: '2026-11-18T10:00:00Z',
      },
    ];

    render(
      <MemoryRouter>
        <WorkspaceTopBar
          invitations={mockInvites}
          onRespondInvitation={handleRespond}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole('button', { name: /notifications: 1 pending/i })).toBeInTheDocument();
    expect(screen.getByTestId('notification-badge')).toHaveTextContent('1');

    fireEvent.click(screen.getByRole('button', { name: /notifications: 1 pending/i }));
    expect(screen.getByText('Beta Launch')).toBeInTheDocument();
  });

  it('renders current date dynamically in top bar badge', () => {
    render(
      <MemoryRouter>
        <WorkspaceTopBar />
      </MemoryRouter>
    );

    const dateBadge = screen.getByTestId('topbar-date');
    expect(dateBadge).toBeInTheDocument();
    expect(dateBadge.textContent).not.toBe('');
  });

  it('renders custom currentDate prop when provided', () => {
    render(
      <MemoryRouter>
        <WorkspaceTopBar currentDate="Friday, 25 Dec 2026" />
      </MemoryRouter>
    );

    expect(screen.getByText('Friday, 25 Dec 2026')).toBeInTheDocument();
  });

  it('renders filter button and opens filter card with aesthetic ticks on click', () => {
    const handleCategory = vi.fn();
    const handlePriority = vi.fn();
    const handleStatus = vi.fn();
    const handleClear = vi.fn();

    render(
      <MemoryRouter>
        <WorkspaceTopBar
          title="Filter Test"
          categoryFilter="personal"
          onToggleCategoryFilter={handleCategory}
          onTogglePriorityFilter={handlePriority}
          onToggleStatusFilter={handleStatus}
          onClearFilters={handleClear}
        />
      </MemoryRouter>
    );

    // Filter button is present
    const filterBtn = screen.getByRole('button', { name: /filter tasks/i });
    expect(filterBtn).toBeInTheDocument();

    // Click to open filter popover
    fireEvent.click(filterBtn);

    // Dialog card is visible with sections: Category, Priority, Timeline / Status
    expect(screen.getByRole('dialog', { name: /filter options/i })).toBeInTheDocument();
    expect(screen.getByText(/^category$/i)).toBeInTheDocument();
    expect(screen.getByText(/^priority$/i)).toBeInTheDocument();
    expect(screen.getByText(/^timeline \/ status$/i)).toBeInTheDocument();

    // Personal category is ticked
    const personalOption = screen.getByRole('button', { name: /personal/i });
    expect(personalOption).toBeInTheDocument();

    // Click High Priority option
    const highPriorityOption = screen.getByRole('button', { name: /high priority/i });
    fireEvent.click(highPriorityOption);
    expect(handlePriority).toHaveBeenCalledWith('high');

    // Click Due Today status option
    const dueTodayOption = screen.getByRole('button', { name: /due today/i });
    fireEvent.click(dueTodayOption);
    expect(handleStatus).toHaveBeenCalledWith('today');

    // Clear all filters button is present when active
    const clearBtn = screen.getByRole('button', { name: /clear all filters/i });
    fireEvent.click(clearBtn);
    expect(handleClear).toHaveBeenCalledTimes(1);
  });

  it('supports multi-select categories and displays correct filter badge count', () => {
    const handleCategory = vi.fn();
    render(
      <MemoryRouter>
        <WorkspaceTopBar
          title="Multi Category Test"
          selectedCategories={['personal', 'work']}
          onToggleCategoryFilter={handleCategory}
        />
      </MemoryRouter>
    );

    // Button label reflects multi-filters: Filters (2)
    expect(screen.getByText('Filters (2)')).toBeInTheDocument();

    const filterBtn = screen.getByRole('button', { name: /filter tasks/i });
    fireEvent.click(filterBtn);

    // Both personal and work should be checked
    const personalOption = screen.getByRole('button', { name: /personal/i });
    const workOption = screen.getByRole('button', { name: /work \/ professional/i });
    expect(personalOption).toBeInTheDocument();
    expect(workOption).toBeInTheDocument();

    // Clicking Household/Living triggers toggle with 'home'
    const homeOption = screen.getByRole('button', { name: /household \/ living/i });
    fireEvent.click(homeOption);
    expect(handleCategory).toHaveBeenCalledWith('home');
  });

  it('changes top bar layout and breadcrumbs when on the settings page', () => {
    render(
      <MemoryRouter initialEntries={['/workspace/settings']}>
        <WorkspaceTopBar basePath="/workspace" isSettings={true} />
      </MemoryRouter>
    );

    expect(screen.getByText('Settings')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to dashboard/i })).toBeInTheDocument();
    expect(screen.getByText('Preferences & Customization')).toBeInTheDocument();
    expect(screen.queryByLabelText(/search tasks/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/filter tasks/i)).not.toBeInTheDocument();
  });

  it('renders global sort button and triggers sort changes including 3-state priority', () => {
    const handleGlobalSort = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <WorkspaceTopBar globalSort="my_order" onGlobalSortChange={handleGlobalSort} />
      </MemoryRouter>
    );

    const sortBtn = screen.getByRole('button', { name: /sort all boards/i });
    expect(sortBtn).toHaveTextContent('Sort');
    fireEvent.click(sortBtn);

    expect(screen.getByRole('menuitem', { name: 'Date' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Title' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Priority' }));
    expect(handleGlobalSort).toHaveBeenCalledWith('priority_desc');

    rerender(
      <MemoryRouter>
        <WorkspaceTopBar globalSort="priority_desc" onGlobalSortChange={handleGlobalSort} />
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: /sort all boards/i })).toHaveTextContent('Priority (High-Low)');
    fireEvent.click(screen.getByRole('button', { name: /sort all boards/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Priority (High to Low)' }));
    expect(handleGlobalSort).toHaveBeenCalledWith('priority_asc');

    rerender(
      <MemoryRouter>
        <WorkspaceTopBar globalSort="priority_asc" onGlobalSortChange={handleGlobalSort} />
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: /sort all boards/i })).toHaveTextContent('Priority (Low-High)');
    fireEvent.click(screen.getByRole('button', { name: /sort all boards/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Priority (Low to High)' }));
    expect(handleGlobalSort).toHaveBeenCalledWith('my_order');
  });
});
