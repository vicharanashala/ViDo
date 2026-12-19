import React, { useState, useEffect, useMemo } from 'react';
import { SampleTask, SAMPLE_TASKS, BENCHMARK_DATE_STR, BENCHMARK_DATE_TIME } from '../../../data/sampleTasks';
import { getHomeDashboardTasks, HomeDashboardTasks } from '../../../data/taskFilters';
import { toDateStr } from '../../../data/taskDeadline';
import { DEFAULT_CATEGORIES, type UserCategory } from '../../../data/categories';
import { TaskInspectorPane } from '../TaskInspectorPane';
import { Badge, Button } from '../../../components/ui';
import {
  CheckCircle2,
  AlertCircle,
  Clock,
  Plus,
  Search,
  MessageSquare,
  Inbox,
} from 'lucide-react';
import type { GlobalPriorityFilter } from '../WorkspaceTopBar';
import { getDefaultDueTime, getTodayDateString, getCurrentTimeString } from '../../../utils/dateUtils';

export interface HomeViewProps {
  isPreview?: boolean;
  now?: Date;
  basePath?: string;
  user?: {
    name: string;
    email?: string;
  };
  tasks?: SampleTask[];
  categories?: UserCategory[];
  dashboard?: HomeDashboardTasks;
  initialTab?: 'dashboard' | 'tasks';
  initialStatus?: 'today' | 'needsAttention' | 'upcoming' | 'completed' | 'all';
  searchQuery?: string;
  priorityFilter?: GlobalPriorityFilter;
  onClearGlobalFilters?: () => void;
  onTaskClick: (task: SampleTask) => void;
  onToggleTask?: (task: SampleTask) => void;
  onCreateTask?: (task: SampleTask) => void;
  onAddCheckpoint?: (task: SampleTask, note: string) => Promise<SampleTask> | SampleTask;
  onUpdateTask?: (taskId: string, updates: Partial<SampleTask>) => Promise<SampleTask>;
  onDeleteTask?: (task: SampleTask) => Promise<void>;
  onNewTaskClick?: () => void;
}

export type StatusFilter = 'all' | 'today' | 'needsAttention' | 'upcoming' | 'completed';

function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
}

export const HomeView: React.FC<HomeViewProps> = ({
  isPreview = true,
  now: nowProp,
  tasks,
  categories = DEFAULT_CATEGORIES,
  initialTab = 'dashboard',
  initialStatus = 'today',
  searchQuery = '',
  priorityFilter: globalPriorityFilter = 'all',
  onClearGlobalFilters,
  onToggleTask,
  onCreateTask,
  onAddCheckpoint,
  onUpdateTask,
  onDeleteTask,
  onNewTaskClick,
}) => {
  const [currentNow, setCurrentNow] = useState<Date>(() => nowProp ?? new Date());
  const allTasks = tasks ?? SAMPLE_TASKS;
  const benchmarkDateStr = isPreview ? BENCHMARK_DATE_STR : toDateStr(currentNow);
  const benchmarkDateTime = isPreview ? BENCHMARK_DATE_TIME : currentNow.toISOString();
  const todayRef = isPreview ? BENCHMARK_DATE_STR : toDateStr(currentNow);

  const currentDashboard = useMemo(
    () => getHomeDashboardTasks(allTasks, benchmarkDateStr, benchmarkDateTime, todayRef),
    [allTasks, benchmarkDateStr, benchmarkDateTime, todayRef]
  );

  const [scope, setScope] = useState<StatusFilter>(
    initialTab === 'tasks' ? 'all' : initialStatus
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [showMobileInspector, setShowMobileInspector] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');

  useEffect(() => {
    setScope(initialTab === 'tasks' ? 'all' : initialStatus);
  }, [initialTab, initialStatus]);

  useEffect(() => {
    if (nowProp) {
      setCurrentNow(nowProp);
      return;
    }
    const interval = window.setInterval(() => setCurrentNow(new Date()), 60000);
    return () => window.clearInterval(interval);
  }, [nowProp]);

  const scopeTasks = useMemo(() => {
    let base: SampleTask[];
    if (scope === 'today') base = currentDashboard.today.items;
    else if (scope === 'needsAttention') base = currentDashboard.needsAttention.items;
    else if (scope === 'upcoming') base = currentDashboard.upcoming.items;
    else if (scope === 'completed') base = currentDashboard.recentlyCompleted.items;
    else base = allTasks.filter((t) => t.state === 'active' && !t.isArchived);

    if (categoryFilter !== 'all') {
      base = base.filter((t) => t.category === categoryFilter);
    }
    return base;
  }, [scope, currentDashboard, allTasks, categoryFilter]);

  const activeTask = useMemo(() => {
    if (selectedTaskId) {
      const fromScope = scopeTasks.find((t) => t.id === selectedTaskId);
      if (fromScope) return fromScope;
      const fromAll = allTasks.find((t) => t.id === selectedTaskId);
      if (fromAll) return fromAll;
    }
    return scopeTasks[0] ?? null;
  }, [selectedTaskId, scopeTasks, allTasks]);

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed || !onCreateTask) return;

    const nowIso = new Date().toISOString();
    const dueDate = isPreview ? BENCHMARK_DATE_STR : getTodayDateString(currentNow);
    const newTask: SampleTask = {
      id: `task-${Date.now()}`,
      title: trimmed,
      dueDate,
      dueTime: getDefaultDueTime(),
      priority: 'medium',
      state: 'active',
      category: categoryFilter !== 'all' ? categoryFilter : 'personal',
      createdAt: nowIso,
      checkpoints: [
        {
          id: `cp-${Date.now()}`,
          timestamp: nowIso,
          note: 'Quick-added from workbench.',
        },
      ],
    };
    onCreateTask(newTask);
    setQuickTitle('');
    setSelectedTaskId(newTask.id);
  };

  const todayStr = getTodayDateString();
  const currentTimeStr = getCurrentTimeString();
  const hasGlobalFilter = Boolean(searchQuery.trim()) || globalPriorityFilter !== 'all';

  const scopes: { id: StatusFilter; label: string; count: number; accent?: 'red' | 'green' | 'teal' }[] = [
    { id: 'today', label: 'Today', count: currentDashboard.today.totalCount, accent: 'teal' },
    { id: 'needsAttention', label: 'Attention', count: currentDashboard.needsAttention.totalCount, accent: 'red' },
    { id: 'upcoming', label: 'Upcoming', count: currentDashboard.upcoming.totalCount },
    { id: 'all', label: 'All Active', count: allTasks.filter((t) => t.state === 'active' && !t.isArchived).length },
    { id: 'completed', label: 'Delivered', count: currentDashboard.recentlyCompleted.totalCount, accent: 'green' },
  ];

  return (
    <div
      className={`grid grid-cols-1 lg:grid-cols-12 lg:overflow-hidden ${
        isPreview ? 'lg:h-[calc(100vh-142px)]' : 'lg:h-[calc(100vh-100px)]'
      }`}
    >
      {/* LEFT PANE: Interactive Task Index */}
      <div
        className={`lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[var(--line)] bg-[var(--canvas)] flex flex-col min-h-0 ${
          showMobileInspector ? 'hidden lg:flex' : 'flex'
        }`}
      >
        {/* Pane Header & Scope Switcher */}
        <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-[var(--line)] bg-[var(--surface)]/70 space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-lg font-bold tracking-[-0.02em] text-[var(--ink)]">
              {initialTab === 'tasks' ? 'All Tasks' : 'Focus Workbench'}
            </h1>
            {hasGlobalFilter && onClearGlobalFilters && (
              <button
                type="button"
                onClick={onClearGlobalFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                <Search className="w-3 h-3" /> Clear filter
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Task scope"
            className="flex flex-wrap items-center gap-1.5"
          >
            {scopes.map((item) => {
              const isSelected = scope === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setScope(item.id);
                    setSelectedTaskId(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--ink)] text-[var(--surface)]'
                      : 'bg-[var(--rail)]/70 text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--rail)]'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`tabular-nums ${
                      isSelected
                        ? 'text-white/80'
                        : item.accent === 'red' && item.count > 0
                        ? 'text-[var(--red)]'
                        : item.accent === 'green' && item.count > 0
                        ? 'text-[var(--green)]'
                        : 'text-[var(--faint)]'
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Wrapping Category Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={categoryFilter === 'all'}
              onClick={() => setCategoryFilter('all')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                categoryFilter === 'all'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              All categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                aria-pressed={categoryFilter === cat.id}
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                  categoryFilter === cat.id
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Inline Quick-Add Input */}
        {onCreateTask && scope !== 'completed' && (
          <form
            onSubmit={handleQuickAdd}
            className="px-4 py-2.5 border-b border-[var(--line)] bg-[var(--canvas)] flex items-center gap-2 shrink-0"
          >
            <Plus className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Quick add a task for today and press Enter..."
              aria-label="Quick add task"
              className="flex-1 min-w-0 bg-transparent text-sm text-[var(--ink)] placeholder-[var(--faint)] focus-visible:outline-none"
            />
            {quickTitle.trim() && (
              <Button type="submit" variant="primary" size="sm" className="py-1 px-2.5 text-xs">
                Add
              </Button>
            )}
          </form>
        )}

        {/* Clickable Master Task List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[var(--line)] workspace-sidebar-scrollbar">
          {scopeTasks.length > 0 ? (
            scopeTasks.map((task) => {
              const isSelected = activeTask?.id === task.id;
              const isCompleted = task.state === 'completed';
              const isOverdue =
                task.state === 'active' &&
                ((task.dueDate < todayStr && (!isPreview || task.dueDate < '2026-11-17')) ||
                  (task.dueDate === todayStr && !!task.dueTime && task.dueTime < currentTimeStr));
              const isDueToday =
                task.state === 'active' &&
                (task.dueDate === todayStr || (isPreview && task.dueDate === '2026-11-17')) &&
                !isOverdue;

              return (
                <div
                  key={task.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setSelectedTaskId(task.id);
                    setShowMobileInspector(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedTaskId(task.id);
                      setShowMobileInspector(true);
                    }
                  }}
                  aria-label={`Select task: ${task.title}`}
                  className={`flex items-start gap-3 px-4 sm:px-5 py-3.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-soft)]/75'
                      : 'bg-[var(--surface)]/50 hover:bg-[var(--surface)]'
                  }`}
                >
                  {onToggleTask ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTask(task);
                      }}
                      onKeyDown={(e) => e.stopPropagation()}
                      aria-label={
                        isCompleted
                          ? `Mark "${task.title}" as active`
                          : `Mark "${task.title}" as completed`
                      }
                      aria-pressed={isCompleted}
                      className="mt-0.5 shrink-0 w-5 h-5 rounded-full flex items-center justify-center cursor-pointer hover:bg-[var(--rail)]"
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="w-4.5 h-4.5 text-[var(--green)]" />
                      ) : isOverdue ? (
                        <span className="w-4 h-4 rounded-full border-2 border-[var(--red)]/70" />
                      ) : (
                        <span className="w-4 h-4 rounded-full border-2 border-[var(--line-strong)] hover:border-[var(--accent)]" />
                      )}
                    </button>
                  ) : (
                    <span className="mt-0.5 shrink-0 w-5 h-5 flex items-center justify-center">
                      {isCompleted ? (
                        <CheckCircle2 className="w-4 h-4 text-[var(--green)]" />
                      ) : (
                        <span className="w-3.5 h-3.5 rounded-full border-2 border-[var(--line-strong)]" />
                      )}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`text-sm font-semibold leading-snug ${
                          isCompleted
                            ? 'line-through text-[var(--faint)]'
                            : isSelected
                            ? 'text-[var(--accent)]'
                            : 'text-[var(--ink)]'
                        }`}
                      >
                        {task.title}
                      </span>
                      {task.priority === 'high' && (
                        <Badge variant="danger" size="sm" className="text-[10px] px-1.5 py-0 shrink-0">
                          High
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs tabular-nums">
                      <span className="capitalize text-[var(--faint)] font-medium">{task.category}</span>
                      <span className="text-[var(--line-strong)]" aria-hidden="true">·</span>
                      {isOverdue ? (
                        <span className="text-[var(--red)] font-medium inline-flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" /> {formatShortDate(task.dueDate)}
                        </span>
                      ) : isDueToday ? (
                        <span className="text-[var(--accent)] font-medium inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Today{task.dueTime ? ` ${task.dueTime}` : ''}
                        </span>
                      ) : (
                        <span className="text-[var(--muted)]">{formatShortDate(task.dueDate)}</span>
                      )}
                      {task.checkpoints && task.checkpoints.length > 0 && (
                        <>
                          <span className="text-[var(--line-strong)]" aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-[var(--faint)]">
                            <MessageSquare className="w-3 h-3" /> {task.checkpoints.length}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-10 text-center space-y-2.5">
              <div className="w-10 h-10 rounded-lg bg-[var(--rail)] text-[var(--faint)] flex items-center justify-center mx-auto">
                <Inbox className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[var(--ink)]">Nothing in this list</p>
              <p className="text-xs text-[var(--muted)]">
                Try switching scope or clearing filters to view other responsibilities.
              </p>
              {onNewTaskClick && (
                <div className="pt-1">
                  <Button variant="secondary" size="sm" onClick={onNewTaskClick}>
                    <Plus className="w-3.5 h-3.5" /> Create Task
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT PANE: Always-Live Task & Checkpoint Inspector */}
      <div
        className={`lg:col-span-7 bg-[var(--surface)] min-h-[420px] lg:min-h-0 flex flex-col overflow-hidden ${
          showMobileInspector ? 'flex' : 'hidden lg:flex'
        }`}
      >
        <TaskInspectorPane
          task={activeTask}
          categories={categories}
          isPreview={isPreview}
          onBack={() => setShowMobileInspector(false)}
          onToggleTask={onToggleTask}
          onAddCheckpoint={onAddCheckpoint}
          onUpdateTask={onUpdateTask}
          onDeleteTask={onDeleteTask}
        />
      </div>
    </div>
  );
};
