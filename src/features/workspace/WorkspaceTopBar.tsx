import React, { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Search,
  Filter,
  LogOut,
  ChevronRight,
  ChevronDown,
  Settings,
  Sliders,
  ArrowLeft,
  Palette,
  Check,
  Plus,
  Users,
  X,
  CheckSquare,
  Clock,
  AlertCircle,
  Calendar,
  CheckCircle2,
  Archive,
} from 'lucide-react';
import { NotificationBell } from '../teams/NotificationBell';
import { getTeamRepository } from '../teams/teamRepository';
import { Team, TeamInvitation } from '../teams/types';
import { formatTopBarDate } from '../../utils/dateUtils';
import { Button } from '../../components/ui';

export type GlobalPriorityFilter = 'all' | 'high' | 'medium' | 'low' | 'none';

export interface WorkspaceTopBarProps {
  isPreview?: boolean;
  user?: {
    id?: string;
    name: string;
    email?: string;
  };
  authMode?: 'firebase' | 'emulator' | 'unconfigured';
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  priorityFilter?: GlobalPriorityFilter;
  onPriorityFilterChange?: (priority: GlobalPriorityFilter) => void;
  onSearchFocus?: () => void;
  onOpenMobileMenu?: () => void;
  onOpenSettings?: () => void;
  onNewTaskClick?: () => void;
  onCreateTeamClick?: () => void;
  onSignOut?: () => void;
  invitations?: TeamInvitation[];
  onRespondInvitation?: (invitationId: string, accept: boolean) => Promise<void>;
  currentDate?: string;
  basePath?: string;
  isSettings?: boolean;
  teams?: Team[];
  counts?: {
    total?: number;
    today: number;
    needsAttention: number;
    upcoming: number;
    completed: number;
    archived: number;
  };
}

const PRIORITY_OPTIONS: { value: GlobalPriorityFilter; label: string }[] = [
  { value: 'all', label: 'All Priorities' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
  { value: 'none', label: 'No Priority' },
];

export const WorkspaceTopBar: React.FC<WorkspaceTopBarProps> = ({
  isPreview = true,
  user,
  authMode: _authMode,
  searchQuery: controlledSearch,
  onSearchChange,
  priorityFilter: controlledPriority,
  onPriorityFilterChange,
  onSearchFocus,
  onOpenSettings,
  onNewTaskClick,
  onCreateTeamClick,
  onSignOut,
  invitations: propInvitations,
  onRespondInvitation,
  currentDate: propCurrentDate,
  basePath = '/preview',
  isSettings: propIsSettings,
  teams = [],
  counts,
}) => {
  const location = useLocation();
  const isSettingsPage = propIsSettings ?? location.pathname.endsWith('/settings');
  const userName = isPreview ? 'Demo User' : user?.name || 'User';
  const userInitials = isPreview
    ? 'DU'
    : userName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
  const userEmail = isPreview ? 'demo@vido.app' : user?.email || 'workspace@vido.app';
  const userId = isPreview ? 'demo-user-uid' : user?.id || 'user-1';

  const [internalSearch, setInternalSearch] = useState('');
  const [internalPriority, setInternalPriority] = useState<GlobalPriorityFilter>('all');
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isTeamsMenuOpen, setIsTeamsMenuOpen] = useState(false);
  const [isTasksMenuOpen, setIsTasksMenuOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const filterMenuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const teamsMenuRef = useRef<HTMLDivElement>(null);
  const tasksMenuRef = useRef<HTMLDivElement>(null);

  const searchQuery = controlledSearch ?? internalSearch;
  const priorityFilter = controlledPriority ?? internalPriority;

  const setSearchQuery = (next: string) => {
    setInternalSearch(next);
    onSearchChange?.(next);
  };

  const setPriorityFilter = (next: GlobalPriorityFilter) => {
    setInternalPriority(next);
    onPriorityFilterChange?.(next);
    setIsFilterMenuOpen(false);
  };

  const [displayDate, setDisplayDate] = useState<string>(() => propCurrentDate ?? formatTopBarDate());

  useEffect(() => {
    if (propCurrentDate) {
      setDisplayDate(propCurrentDate);
      return;
    }
    const interval = setInterval(() => {
      setDisplayDate(formatTopBarDate());
    }, 60000);
    return () => clearInterval(interval);
  }, [propCurrentDate]);

  useEffect(() => {
    if (isSettingsPage) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSettingsPage]);

  useEffect(() => {
    if (!isFilterMenuOpen && !isProfileMenuOpen && !isTeamsMenuOpen && !isTasksMenuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setIsFilterMenuOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setIsProfileMenuOpen(false);
      }
      if (teamsMenuRef.current && !teamsMenuRef.current.contains(e.target as Node)) {
        setIsTeamsMenuOpen(false);
      }
      if (tasksMenuRef.current && !tasksMenuRef.current.contains(e.target as Node)) {
        setIsTasksMenuOpen(false);
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFilterMenuOpen(false);
        setIsProfileMenuOpen(false);
        setIsTeamsMenuOpen(false);
        setIsTasksMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isFilterMenuOpen, isProfileMenuOpen, isTeamsMenuOpen, isTasksMenuOpen]);

  const [internalInvitations, setInternalInvitations] = useState<TeamInvitation[]>([]);

  useEffect(() => {
    if (propInvitations !== undefined) return;
    const repo = getTeamRepository();
    const unsubscribe = repo.subscribeToInvitations(userEmail, (invites) => {
      setInternalInvitations(invites);
    });
    return unsubscribe;
  }, [userEmail, propInvitations]);

  const activeInvitations = propInvitations ?? internalInvitations;

  const handleRespond = async (invitationId: string, accept: boolean) => {
    if (onRespondInvitation) {
      await onRespondInvitation(invitationId, accept);
      return;
    }
    const repo = getTeamRepository();
    await repo.respondToInvitation(invitationId, accept, {
      id: userId,
      email: userEmail,
      name: userName,
    });
  };

  const activePriorityLabel =
    PRIORITY_OPTIONS.find((opt) => opt.value === priorityFilter)?.label ?? 'All Priorities';

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    `relative h-full inline-flex items-center gap-1.5 px-3 text-sm font-medium whitespace-nowrap transition-colors ${
      isActive
        ? 'text-[var(--ink)] font-semibold after:absolute after:inset-x-1.5 after:bottom-0 after:h-0.5 after:bg-[var(--accent)]'
        : 'text-[var(--muted)] hover:text-[var(--ink)]'
    }`;

  const isTeamActive = location.pathname.startsWith(`${basePath}/team/`);
  const isTasksActive =
    location.pathname === `${basePath}/tasks` ||
    location.pathname === `${basePath}/today` ||
    location.pathname === `${basePath}/needs-attention` ||
    location.pathname === `${basePath}/upcoming` ||
    location.pathname === `${basePath}/completed` ||
    location.pathname === `${basePath}/archived`;

  const activeTasksLabel =
    location.pathname === `${basePath}/today`
      ? 'Today'
      : location.pathname === `${basePath}/needs-attention`
      ? 'Attention'
      : location.pathname === `${basePath}/upcoming`
      ? 'Upcoming'
      : location.pathname === `${basePath}/completed`
      ? 'Completed'
      : location.pathname === `${basePath}/archived`
      ? 'Archived'
      : null;

  const taskViewItems = [
    {
      label: 'All Tasks',
      desc: 'Active task workbench',
      to: `${basePath}/tasks`,
      icon: CheckSquare,
      count: counts?.total,
      tone: 'text-[var(--ink)]',
    },
    {
      label: "Today's Work",
      desc: 'Due before end of day',
      to: `${basePath}/today`,
      icon: Clock,
      count: counts?.today,
      tone: 'text-[var(--accent)]',
    },
    {
      label: 'Needs Attention',
      desc: 'Overdue or urgent items',
      to: `${basePath}/needs-attention`,
      icon: AlertCircle,
      count: counts?.needsAttention,
      tone: 'text-[var(--red)]',
    },
    {
      label: 'Upcoming',
      desc: 'Scheduled beyond today',
      to: `${basePath}/upcoming`,
      icon: Calendar,
      count: counts?.upcoming,
      tone: 'text-[var(--muted)]',
    },
    {
      label: 'Completed',
      desc: 'Delivered task history',
      to: `${basePath}/completed`,
      icon: CheckCircle2,
      count: counts?.completed,
      tone: 'text-[var(--green)]',
    },
    {
      label: 'Archived',
      desc: 'Shelved tasks & logs',
      to: `${basePath}/archived`,
      icon: Archive,
      count: counts?.archived,
      tone: 'text-[var(--faint)]',
    },
  ];

  return (
    <header
      className={`sticky ${
        isPreview ? 'top-[42px]' : 'top-0'
      } z-30 bg-[var(--rail)] border-b border-[var(--line)]`}
    >
      {/* Row 1: Brand, Global Search, Priority Filter, Primary CTA, Account */}
      <div className="px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <Link to={basePath} className="flex items-center gap-2 shrink-0">
            <span className="w-7 h-7 rounded-md bg-[var(--accent)] text-white flex items-center justify-center font-display font-extrabold text-sm">
              V
            </span>
            <span className="font-display font-bold text-base tracking-[-0.02em] text-[var(--ink)]">
              ViDo
            </span>
          </Link>

          {isSettingsPage ? (
            <div className="flex items-center gap-1.5 text-sm pl-2 border-l border-[var(--line-strong)]">
              <Link to={basePath} className="text-[var(--muted)] hover:text-[var(--ink)]">
                Workspace
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-[var(--faint)]" />
              <span className="font-semibold text-[var(--ink)] inline-flex items-center gap-1">
                <Settings className="w-3.5 h-3.5 text-[var(--accent)]" /> Settings
              </span>
            </div>
          ) : (
            <span className="hidden md:inline-block text-xs text-[var(--faint)] pl-3 border-l border-[var(--line-strong)] tabular-nums" data-testid="topbar-date">
              {displayDate}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 flex-1 justify-end min-w-0">
          {isSettingsPage ? (
            <>
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--surface)] text-[var(--muted)] border border-[var(--line)]">
                <Sliders className="w-3.5 h-3.5 text-[var(--accent)]" /> Preferences & Customization
              </span>
              <Link
                to={basePath}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
              </Link>
            </>
          ) : (
            <>
              <div className="relative flex-1 max-w-[200px] sm:max-w-xs">
                <Search className="w-3.5 h-3.5 text-[var(--faint)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={onSearchFocus}
                  placeholder="Search tasks..."
                  aria-label="Search tasks"
                  className="w-full pl-8 pr-11 py-1.5 text-sm bg-[var(--surface)] border border-[var(--line)] rounded-lg text-[var(--ink)] placeholder-[var(--faint)] hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-colors"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-[var(--faint)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <kbd className="hidden sm:inline-block absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[var(--faint)] bg-[var(--canvas)] border border-[var(--line)] px-1.5 py-0.5 rounded pointer-events-none">
                    ⌘K
                  </kbd>
                )}
              </div>

              <div className="relative shrink-0" ref={filterMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsFilterMenuOpen((prev) => !prev)}
                  aria-label="Filter tasks by priority"
                  aria-expanded={isFilterMenuOpen}
                  aria-haspopup="menu"
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    priorityFilter !== 'all'
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent)] font-semibold'
                      : 'bg-[var(--surface)] border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--line-strong)]'
                  }`}
                >
                  <Filter className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline">{activePriorityLabel}</span>
                </button>

                {isFilterMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Priority filter options"
                    className="absolute right-0 top-full mt-1.5 w-44 p-1 bg-[var(--surface)] border border-[var(--line)] rounded-xl shadow-lg z-40"
                  >
                    {PRIORITY_OPTIONS.map((option) => {
                      const isSelected = priorityFilter === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="menuitemradio"
                          aria-checked={isSelected}
                          onClick={() => setPriorityFilter(option.value)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                              : 'text-[var(--ink)] hover:bg-[var(--canvas)]'
                          }`}
                        >
                          <span>{option.label}</span>
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {onNewTaskClick && (
                <Button variant="primary" size="sm" onClick={onNewTaskClick} className="px-3 py-1.5 text-xs sm:text-sm font-semibold shrink-0">
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">New Task</span>
                </Button>
              )}
            </>
          )}

          <NotificationBell invitations={activeInvitations} onRespond={handleRespond} />

          <div className="relative pl-1.5 border-l border-[var(--line-strong)] shrink-0" ref={profileMenuRef}>
            <button
              type="button"
              onClick={() => setIsProfileMenuOpen((prev) => !prev)}
              aria-label={`Account menu for ${userName}`}
              aria-expanded={isProfileMenuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2 p-1 rounded-lg hover:bg-[var(--surface)]/70 transition-colors cursor-pointer"
            >
              <div className="w-7 h-7 rounded-full bg-[var(--accent)] text-white font-bold text-xs flex items-center justify-center shrink-0">
                {userInitials}
              </div>
              <span className="hidden xl:inline text-xs font-semibold text-[var(--ink)]">
                {userName}
              </span>
            </button>

            {isProfileMenuOpen && (
              <div
                role="menu"
                aria-label="Account actions"
                className="absolute right-0 top-full mt-1.5 w-52 p-1 bg-[var(--surface)] border border-[var(--line)] rounded-xl shadow-lg z-40"
              >
                <div className="px-2.5 py-2 border-b border-[var(--line)] mb-1">
                  <p className="text-xs font-semibold text-[var(--ink)] truncate">{userName}</p>
                  <p className="text-[11px] text-[var(--faint)] truncate">{userEmail}</p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsProfileMenuOpen(false);
                    onOpenSettings?.();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm text-[var(--ink)] hover:bg-[var(--canvas)] cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-[var(--faint)]" />
                  <span>Settings</span>
                </button>
                <Link
                  to="/style-lab"
                  role="menuitem"
                  onClick={() => setIsProfileMenuOpen(false)}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm text-[var(--ink)] hover:bg-[var(--canvas)]"
                >
                  <Palette className="w-4 h-4 text-[var(--faint)]" />
                  <span>Theme Lab</span>
                </Link>
                {onSignOut && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm text-[var(--red)] hover:bg-[var(--red-soft)] cursor-pointer mt-0.5"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Clean Top Navigation Bar with Unified Tasks & Teams Dropdowns */}
      {!isSettingsPage && (
        <nav
          aria-label="Workspace navigation"
          className="px-3 sm:px-6 h-[44px] border-t border-[var(--line)] bg-[var(--surface)] flex items-center justify-between gap-2 relative"
        >
          <div className="flex items-center gap-0.5 h-full">
            <NavLink to={basePath} end className={tabClass}>
              Dashboard
            </NavLink>

            {/* Unified Tasks Dropdown covering all task views, priorities & quick create */}
            <div className="relative h-full flex items-center" ref={tasksMenuRef}>
              <button
                type="button"
                onClick={() => setIsTasksMenuOpen((prev) => !prev)}
                aria-expanded={isTasksMenuOpen}
                aria-haspopup="menu"
                className={`relative h-full inline-flex items-center gap-1.5 px-3 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isTasksActive || isTasksMenuOpen
                    ? 'text-[var(--ink)] font-semibold after:absolute after:inset-x-1.5 after:bottom-0 after:h-0.5 after:bg-[var(--accent)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                <span>Tasks</span>
                {activeTasksLabel && (
                  <span className="text-xs font-medium text-[var(--accent)] hidden sm:inline">
                    · {activeTasksLabel}
                  </span>
                )}
                {counts?.total !== undefined && !activeTasksLabel && (
                  <span className="text-[11px] tabular-nums text-[var(--faint)]">
                    {counts.total}
                  </span>
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[var(--faint)] transition-transform duration-150 ${
                    isTasksMenuOpen ? 'rotate-180 text-[var(--accent)]' : ''
                  }`}
                />
              </button>

              {isTasksMenuOpen && (
                <div
                  role="menu"
                  aria-label="Tasks menu"
                  className="absolute left-0 top-full mt-1.5 w-[min(20rem,calc(100vw-1.5rem))] p-1.5 bg-[var(--surface)] border border-[var(--line)] rounded-xl shadow-lg z-50"
                >
                  <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--faint)]">
                    Task Views
                  </div>
                  <div className="space-y-0.5">
                    {taskViewItems.map((item) => {
                      const Icon = item.icon;
                      const isCurrent = location.pathname === item.to;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          role="menuitem"
                          onClick={() => setIsTasksMenuOpen(false)}
                          className={`flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg transition-colors ${
                            isCurrent
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'hover:bg-[var(--canvas)] text-[var(--ink)]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon className={`w-4 h-4 shrink-0 ${isCurrent ? 'text-[var(--accent)]' : item.tone}`} />
                            <div className="min-w-0">
                              <span className="block text-sm font-medium leading-tight">
                                {item.label}
                              </span>
                              <span className="block text-[11px] text-[var(--faint)] leading-tight mt-0.5">
                                {item.desc}
                              </span>
                            </div>
                          </div>
                          {item.count !== undefined && (
                            <span
                              className={`text-xs tabular-nums font-semibold shrink-0 px-1.5 py-0.5 rounded-md ${
                                isCurrent
                                  ? 'bg-[var(--surface)] text-[var(--accent)]'
                                  : item.to.endsWith('/needs-attention') && item.count > 0
                                  ? 'bg-[var(--red-soft)] text-[var(--red)]'
                                  : 'text-[var(--muted)]'
                              }`}
                            >
                              {item.count}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>

                  {/* Quick Priority Filters */}
                  <div className="mt-1.5 pt-2 border-t border-[var(--line)] px-2.5 pb-1">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--faint)] mb-1.5">
                      Filter by Priority
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {PRIORITY_OPTIONS.map((opt) => {
                        const isSelected = priorityFilter === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="menuitemradio"
                            aria-checked={isSelected}
                            onClick={() => {
                              setPriorityFilter(opt.value);
                              setIsTasksMenuOpen(false);
                            }}
                            className={`px-2 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                                : 'bg-[var(--canvas)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--ink)]'
                            }`}
                          >
                            {opt.value === 'all' ? 'All' : opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {onNewTaskClick && (
                    <div className="mt-1.5 pt-1.5 border-t border-[var(--line)]">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsTasksMenuOpen(false);
                          onNewTaskClick();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]/70 transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Create New Task</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <NavLink to={`${basePath}/calendar`} className={tabClass}>
              Calendar
            </NavLink>
            <NavLink to={`${basePath}/analytics`} className={tabClass}>
              Analytics
            </NavLink>
          </div>

          {/* Teams Menu */}
          <div className="relative shrink-0" ref={teamsMenuRef}>
            <button
              type="button"
              onClick={() => setIsTeamsMenuOpen((prev) => !prev)}
              aria-expanded={isTeamsMenuOpen}
              aria-haspopup="menu"
              className={`relative inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium whitespace-nowrap rounded-lg cursor-pointer transition-colors ${
                isTeamActive
                  ? 'text-[var(--accent)] font-semibold bg-[var(--accent-soft)]/70'
                  : 'text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--canvas)]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Teams</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {isTeamsMenuOpen && (
              <div
                role="menu"
                aria-label="Teams menu"
                className="absolute right-0 top-full mt-1.5 w-56 p-1 bg-[var(--surface)] border border-[var(--line)] rounded-xl shadow-lg z-50"
              >
                {teams.length > 0 ? (
                  teams.map((team) => (
                    <Link
                      key={team.id}
                      to={`${basePath}/team/${team.id}`}
                      role="menuitem"
                      onClick={() => setIsTeamsMenuOpen(false)}
                      className="flex items-center justify-between px-2.5 py-2 rounded-lg text-sm text-[var(--ink)] hover:bg-[var(--canvas)]"
                    >
                      <span className="truncate">{team.name}</span>
                      {team.leadId === (user?.id || 'demo-user-1') && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[var(--accent-soft)] text-[var(--accent)] rounded font-semibold">
                          LEAD
                        </span>
                      )}
                    </Link>
                  ))
                ) : (
                  <p className="px-2.5 py-2 text-xs text-[var(--faint)]">No teams yet</p>
                )}
                {onCreateTeamClick && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsTeamsMenuOpen(false);
                      onCreateTeamClick();
                    }}
                    className="w-full flex items-center gap-1.5 px-2.5 py-2 mt-1 border-t border-[var(--line)] text-sm font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]/50 rounded-b-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Create Team
                  </button>
                )}
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
};
