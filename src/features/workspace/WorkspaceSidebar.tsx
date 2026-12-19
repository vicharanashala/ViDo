import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  BarChart3,
  Plus,
  LogOut,
  Users,
  ChevronDown,
  Clock,
  AlertCircle,
  Calendar,
  CheckCircle2,
  Archive,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { Button } from '../../components/ui';
import { Team } from '../teams/types';

export const DEFAULT_SIDEBAR_WIDTH = 256;
export const MIN_SIDEBAR_WIDTH = 240;
export const MAX_SIDEBAR_WIDTH = 480;
export const COLLAPSED_SIDEBAR_WIDTH = 68;
export const SIDEBAR_WIDTH_STORAGE_KEY = 'vido_sidebar_width';
export const SIDEBAR_COLLAPSED_STORAGE_KEY = 'vido_sidebar_collapsed';

export interface WorkspaceSidebarProps {
  isPreview?: boolean;
  basePath?: string;
  user?: {
    id?: string;
    name: string;
    email?: string;
  };
  counts: {
    total?: number;
    today: number;
    needsAttention: number;
    upcoming: number;
    completed: number;
    archived: number;
  };
  teams?: Team[];
  sidebarWidth?: number;
  onSidebarWidthChange?: (width: number) => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  onNewTaskClick?: () => void;
  onCreateTeamClick?: () => void;
  onOpenSettings?: () => void;
  onSignOut?: () => void;
}

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  isPreview = true,
  basePath = '/preview',
  user,
  counts,
  teams = [],
  sidebarWidth: controlledWidth,
  onSidebarWidthChange,
  isMobileOpen = false,
  onCloseMobile,
  onNewTaskClick,
  onCreateTeamClick,
  onOpenSettings,
  onSignOut,
}) => {
  const location = useLocation();

  const [internalWidth, setInternalWidth] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY);
      if (saved) {
        const parsed = Number(saved);
        if (!isNaN(parsed) && parsed >= MIN_SIDEBAR_WIDTH && parsed <= MAX_SIDEBAR_WIDTH) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return DEFAULT_SIDEBAR_WIDTH;
  });

  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const width = controlledWidth ?? internalWidth;
  const widthRef = useRef(width);
  widthRef.current = width;
  const [isResizing, setIsResizing] = useState(false);

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const updateWidth = (newWidth: number) => {
    const clamped = Math.min(Math.max(newWidth, MIN_SIDEBAR_WIDTH), MAX_SIDEBAR_WIDTH);
    setInternalWidth(clamped);
    onSidebarWidthChange?.(clamped);
    try {
      localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(clamped));
    } catch {
      // ignore
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (isCollapsed) return;
    e.preventDefault();
    setIsResizing(true);
  };

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const newWidth = Math.min(Math.max(e.clientX, MIN_SIDEBAR_WIDTH), MAX_SIDEBAR_WIDTH);
      setInternalWidth(newWidth);
      onSidebarWidthChange?.(newWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      try {
        localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(widthRef.current));
      } catch {
        // ignore
      }
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing, onSidebarWidthChange]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!isMobileOpen || !onCloseMobile) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isMobileOpen, onCloseMobile]);

  const handleDoubleClick = () => {
    if (isCollapsed) return;
    updateWidth(DEFAULT_SIDEBAR_WIDTH);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (isCollapsed) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      updateWidth(width - 16);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      updateWidth(width + 16);
    } else if (e.key === 'Home') {
      e.preventDefault();
      updateWidth(MIN_SIDEBAR_WIDTH);
    } else if (e.key === 'End') {
      e.preventDefault();
      updateWidth(MAX_SIDEBAR_WIDTH);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      updateWidth(DEFAULT_SIDEBAR_WIDTH);
    }
  };

  const totalTasks =
    counts.total ?? counts.today + counts.upcoming + counts.needsAttention;

  const dashboardPath = basePath;
  const tasksPath = `${basePath}/tasks`;
  const calendarPath = `${basePath}/calendar`;
  const analyticsPath = `${basePath}/analytics`;
  const settingsPath = `${basePath}/settings`;

  const isTaskRoute =
    location.pathname === tasksPath ||
    location.pathname.startsWith(`${tasksPath}/`) ||
    location.pathname === `${basePath}/today` ||
    location.pathname === `${basePath}/upcoming` ||
    location.pathname === `${basePath}/needs-attention` ||
    location.pathname === `${basePath}/completed` ||
    location.pathname === `${basePath}/archived`;

  const [isTasksOpen, setIsTasksOpen] = useState(isTaskRoute);

  useEffect(() => {
    if (isTaskRoute) {
      setIsTasksOpen(true);
    }
  }, [isTaskRoute]);

  const taskSubItems = [
    {
      label: 'All Tasks',
      path: tasksPath,
      icon: CheckSquare,
      iconColor: 'text-[var(--muted)]',
      count: totalTasks,
    },
    {
      label: "Today's Tasks",
      path: `${basePath}/today`,
      icon: Clock,
      iconColor: 'text-[var(--accent)]',
      count: counts.today,
    },
    {
      label: 'Upcoming',
      path: `${basePath}/upcoming`,
      icon: Calendar,
      iconColor: 'text-[var(--muted)]',
      count: counts.upcoming,
    },
    {
      label: 'Needs Attention',
      path: `${basePath}/needs-attention`,
      icon: AlertCircle,
      iconColor: 'text-[var(--amber)]',
      count: counts.needsAttention,
    },
    {
      label: 'Completed',
      path: `${basePath}/completed`,
      icon: CheckCircle2,
      iconColor: 'text-[var(--green)]',
      count: counts.completed,
    },
    {
      label: 'Archived',
      path: `${basePath}/archived`,
      icon: Archive,
      iconColor: 'text-[var(--faint)]',
      count: counts.archived,
    },
  ];

  const handleNavClick = () => {
    if (isMobileOpen && onCloseMobile) {
      onCloseMobile();
    }
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center ${isCollapsed ? 'justify-center px-2' : 'justify-between px-3'} py-2 rounded-lg text-sm transition-colors duration-150 ${
      isActive
        ? 'bg-[var(--surface)] text-[var(--ink)] font-semibold border border-[var(--line)] shadow-2xs'
        : 'text-[var(--muted)] hover:bg-[var(--surface)]/70 hover:text-[var(--ink)] font-medium border border-transparent'
    }`;

  const renderSidebarContent = (mobileDrawer = false) => {
    const compact = isCollapsed && !mobileDrawer;

    return (
      <div className="flex flex-col justify-between h-full">
        {/* Top Brand & Primary Action */}
        <div className={`${compact ? 'px-2.5 pt-4' : 'px-4 pt-4'} pb-0 shrink-0`}>
          <div className={`flex items-center ${compact ? 'justify-center' : 'justify-between'} mb-4`}>
            <NavLink
              to={dashboardPath}
              onClick={handleNavClick}
              className="flex items-center gap-2.5 min-w-0"
              title="ViDo Workspace"
            >
              <div className="w-8 h-8 rounded-lg bg-[var(--ink)] text-[var(--surface)] flex items-center justify-center font-bold text-sm tracking-tight shrink-0 shadow-2xs">
                V
              </div>
              {!compact && (
                <div className="min-w-0">
                  <span className="font-bold text-base text-[var(--ink)] tracking-tight block leading-tight">
                    ViDo
                  </span>
                  <span className="text-xs text-[var(--faint)] block truncate leading-tight">
                    {user?.name || (isPreview ? 'Demo User' : 'Workspace')}
                  </span>
                </div>
              )}
            </NavLink>

            {mobileDrawer ? (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            ) : !compact ? (
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="p-1.5 rounded-lg text-[var(--faint)] hover:text-[var(--ink)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            ) : null}
          </div>

          {compact && (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="w-full flex items-center justify-center p-2 mb-3 rounded-lg text-[var(--faint)] hover:text-[var(--ink)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          {onNewTaskClick && (
            <div className="mb-4">
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  onNewTaskClick();
                  handleNavClick();
                }}
                aria-label="New Task"
                title={compact ? 'New Task' : undefined}
                className={`w-full justify-center ${compact ? 'px-0 py-2' : 'py-2'} text-sm font-semibold`}
              >
                <Plus className="w-4 h-4 shrink-0" />
                {!compact && <span>New Task</span>}
              </Button>
            </div>
          )}
        </div>

        {/* Scrollable Middle Navigation */}
        <div
          className={`flex-1 overflow-y-auto ${
            compact ? 'px-2.5' : 'px-3'
          } py-1 workspace-sidebar-scrollbar min-h-0`}
        >
          {!compact && (
            <div className="text-[11px] uppercase font-semibold tracking-wider text-[var(--faint)] mb-1.5 px-2.5">
              Workspace
            </div>
          )}

          <nav aria-label="Primary" className="space-y-0.5">
            <NavLink
              to={dashboardPath}
              end
              onClick={handleNavClick}
              title={compact ? 'Dashboard' : undefined}
              className={linkClass}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <LayoutDashboard className="w-4 h-4 text-[var(--accent)] shrink-0" />
                {!compact && <span className="truncate">Dashboard</span>}
              </div>
            </NavLink>

            <div>
              <NavLink
                to={tasksPath}
                onClick={() => {
                  setIsTasksOpen(true);
                  handleNavClick();
                }}
                title={compact ? `Tasks (${totalTasks})` : undefined}
                className={() =>
                  `flex items-center ${compact ? 'justify-center px-2' : 'justify-between px-3'} py-2 rounded-lg text-sm transition-colors duration-150 ${
                    isTaskRoute
                      ? 'bg-[var(--surface)] text-[var(--ink)] font-semibold border border-[var(--line)] shadow-2xs'
                      : 'text-[var(--muted)] hover:bg-[var(--surface)]/70 hover:text-[var(--ink)] font-medium border border-transparent'
                  }`
                }
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckSquare className="w-4 h-4 text-[var(--green)] shrink-0" />
                  {!compact && <span className="truncate">Tasks</span>}
                </div>
                {!compact && (
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-xs font-mono px-1.5 py-0.5 rounded-md bg-[var(--canvas)] border border-[var(--line)] text-[var(--muted)] font-medium">
                      {totalTasks}
                    </span>
                    <button
                      type="button"
                      aria-label={isTasksOpen ? 'Collapse task views' : 'Expand task views'}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsTasksOpen((prev) => !prev);
                      }}
                      className="p-0.5 text-[var(--faint)] hover:text-[var(--ink)] rounded transition-colors cursor-pointer"
                    >
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-150 ${
                          isTasksOpen ? 'rotate-0' : '-rotate-90'
                        }`}
                      />
                    </button>
                  </div>
                )}
              </NavLink>

              {!compact && isTasksOpen && (
                <div className="space-y-0.5 mt-1 mb-1 pl-2.5 border-l border-[var(--line)] ml-5">
                  {taskSubItems.map((item) => (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end
                      onClick={handleNavClick}
                      className={({ isActive }) =>
                        `flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] transition-colors duration-150 ${
                          isActive
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                            : 'text-[var(--muted)] hover:bg-[var(--surface)]/70 hover:text-[var(--ink)] font-medium'
                        }`
                      }
                    >
                      <div className="flex items-center gap-2 truncate">
                        <item.icon className={`w-3.5 h-3.5 shrink-0 ${item.iconColor}`} />
                        <span className="truncate">{item.label}</span>
                      </div>
                      <span className="text-xs font-mono text-[var(--faint)] font-medium shrink-0 ml-1">
                        {item.count}
                      </span>
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          </nav>

          {!compact && (
            <div className="text-[11px] uppercase font-semibold tracking-wider text-[var(--faint)] mb-1.5 mt-5 px-2.5">
              Planning
            </div>
          )}
          <nav aria-label="Planning" className={`space-y-0.5 ${compact ? 'mt-3 pt-3 border-t border-[var(--line)]' : ''}`}>
            <NavLink
              to={calendarPath}
              onClick={handleNavClick}
              title={compact ? 'Calendar' : undefined}
              className={linkClass}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CalendarDays className="w-4 h-4 text-[var(--accent)] shrink-0" />
                {!compact && <span className="truncate">Calendar</span>}
              </div>
            </NavLink>

            <NavLink
              to={analyticsPath}
              onClick={handleNavClick}
              title={compact ? 'Analytics' : undefined}
              className={linkClass}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <BarChart3 className="w-4 h-4 text-[var(--green)] shrink-0" />
                {!compact && <span className="truncate">Analytics</span>}
              </div>
            </NavLink>
          </nav>

          <div className={`${compact ? 'mt-3 pt-3 border-t border-[var(--line)]' : 'mt-5'} mb-2`}>
            {!compact && (
              <div className="text-[11px] uppercase font-semibold tracking-wider text-[var(--faint)] mb-1.5 px-2.5">
                Teams & Shared Projects
              </div>
            )}

            <div className="space-y-0.5">
              {teams && teams.length > 0 ? (
                teams.map((team) => (
                  <NavLink
                    key={team.id}
                    to={`${basePath}/team/${team.id}`}
                    onClick={handleNavClick}
                    title={compact ? team.name : undefined}
                    className={({ isActive }) =>
                      `flex items-center ${compact ? 'justify-center px-2' : 'justify-between px-3'} py-2 rounded-lg text-sm transition-colors duration-150 ${
                        isActive
                          ? 'bg-[var(--surface)] text-[var(--ink)] font-semibold border border-[var(--line)] shadow-2xs'
                          : 'text-[var(--muted)] hover:bg-[var(--surface)]/70 hover:text-[var(--ink)] font-medium border border-transparent'
                      }`
                    }
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Users className="w-4 h-4 text-[var(--accent)] shrink-0" />
                      {!compact && <span className="truncate">{team.name}</span>}
                    </div>
                    {!compact && team.leadId === (user?.id || 'demo-user-1') && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[var(--accent-soft)] text-[var(--accent)] rounded font-semibold shrink-0">
                        LEAD
                      </span>
                    )}
                  </NavLink>
                ))
              ) : (
                !compact && (
                  <div className="px-3 py-1.5 text-xs text-[var(--faint)]">No teams yet</div>
                )
              )}

              {onCreateTeamClick && (
                <button
                  type="button"
                  onClick={() => {
                    onCreateTeamClick();
                    handleNavClick();
                  }}
                  title={compact ? 'Create Team' : undefined}
                  aria-label="Create Team"
                  className={`w-full flex items-center ${
                    compact ? 'justify-center px-2' : 'gap-2 px-3'
                  } py-2 rounded-lg text-sm font-medium text-[var(--muted)] hover:bg-[var(--surface)]/70 hover:text-[var(--ink)] transition-colors cursor-pointer text-left`}
                >
                  <Plus className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  {!compact && <span>Create Team</span>}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Fixed Bottom Utility Footer */}
        <div
          className={`${compact ? 'px-2.5 py-3' : 'px-3 py-3'} border-t border-[var(--line)] space-y-1 text-sm shrink-0 bg-[var(--rail)]`}
        >
          <NavLink
            to={settingsPath}
            title={compact ? 'Settings' : undefined}
            onClick={(e) => {
              if (onOpenSettings) {
                e.preventDefault();
                onOpenSettings();
              }
              handleNavClick();
            }}
            className={linkClass}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Settings className="w-4 h-4 text-[var(--faint)] shrink-0" />
              {!compact && <span>Settings</span>}
            </div>
          </NavLink>

          {onSignOut && (
            <button
              type="button"
              onClick={() => {
                onSignOut();
                handleNavClick();
              }}
              title={compact ? 'Sign Out' : undefined}
              className={`w-full flex items-center ${
                compact ? 'justify-center px-2' : 'gap-2.5 px-3'
              } py-2 rounded-lg text-sm font-medium text-[var(--muted)] hover:text-[var(--red)] hover:bg-[var(--red-soft)] transition-colors cursor-pointer text-left`}
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!compact && <span>Sign Out</span>}
            </button>
          )}
        </div>
      </div>
    );
  };

  const effectiveDesktopWidth = isCollapsed ? COLLAPSED_SIDEBAR_WIDTH : width;

  return (
    <>
      {/* Desktop Light Rail */}
      <aside
        aria-label="Workspace navigation"
        style={{
          width: `${effectiveDesktopWidth}px`,
          minWidth: `${effectiveDesktopWidth}px`,
          maxWidth: `${isCollapsed ? COLLAPSED_SIDEBAR_WIDTH : MAX_SIDEBAR_WIDTH}px`,
        }}
        className={`hidden lg:flex relative bg-[var(--rail)] text-[var(--ink)] flex-col justify-between shrink-0 sticky border-r border-[var(--line)] ${
          isPreview ? 'top-[45px] h-[calc(100vh-45px)]' : 'top-0 h-screen'
        } workspace-sidebar-scrollbar select-none overflow-hidden ${
          isResizing ? 'transition-none' : 'transition-[width,min-width] duration-150'
        }`}
      >
        {renderSidebarContent(false)}

        {!isCollapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar"
            aria-valuenow={width}
            aria-valuemin={MIN_SIDEBAR_WIDTH}
            aria-valuemax={MAX_SIDEBAR_WIDTH}
            tabIndex={0}
            onMouseDown={handleMouseDown}
            onDoubleClick={handleDoubleClick}
            onKeyDown={handleKeyDown}
            title="Drag to resize sidebar (Double-click to reset)"
            className={`absolute top-0 -right-1 bottom-0 w-2 cursor-col-resize z-40 transition-colors group flex items-center justify-center focus-visible:outline-none focus-visible:bg-[var(--accent)] ${
              isResizing
                ? 'bg-[var(--accent)]'
                : 'hover:bg-[var(--accent)]/40 active:bg-[var(--accent)] bg-transparent'
            }`}
          >
            <div
              className={`w-0.5 h-8 rounded-full transition-all ${
                isResizing ? 'bg-white opacity-100' : 'bg-[var(--line-strong)] opacity-0 group-hover:opacity-100'
              }`}
            />
          </div>
        )}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full bg-[var(--rail)] border-r border-[var(--line)] shadow-xl">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}
    </>
  );
};
