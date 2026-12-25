import React, { useState, useRef, useEffect } from 'react';
import { Bell, Check, X, Users, AlertTriangle, Clock, BellRing } from 'lucide-react';
import { TeamInvitation } from './types';
import type { TaskNotification, NotificationUrgency } from '../../data/taskNotifications';

export interface NotificationBellProps {
  invitations: TeamInvitation[];
  onRespond: (invitationId: string, accept: boolean) => Promise<void>;
  insights?: TaskNotification[];
  onOpenTask?: (taskId: string) => void;
  onDismissNotification?: (notification: TaskNotification) => void;
  isLoading?: boolean;
}

const URGENCY_STYLES: Record<
  NotificationUrgency,
  { label: string; className: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  critical: {
    label: 'Critical',
    className: 'bg-[var(--red-soft)] text-[var(--red)] border-[var(--red)]/20',
    Icon: AlertTriangle,
  },
  urgent: {
    label: 'Urgent',
    className: 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber)]/20',
    Icon: BellRing,
  },
  attention: {
    label: 'Attention',
    className: 'bg-[var(--accent-soft)] text-[var(--accent-ink)] border-[var(--accent)]/20',
    Icon: Clock,
  },
};

export const NotificationBell: React.FC<NotificationBellProps> = ({
  invitations,
  onRespond,
  insights = [],
  onOpenTask,
  onDismissNotification,
  isLoading = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const pendingCount = invitations.length;
  const totalCount = pendingCount + insights.length;
  const ariaLabel =
    insights.length === 0
      ? `Notifications: ${pendingCount} pending invitations`
      : `Notifications: ${totalCount} alerts (${insights.length} task alerts, ${pendingCount} pending invitations)`;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleAction = async (invitationId: string, accept: boolean) => {
    try {
      setRespondingId(invitationId);
      await onRespond(invitationId, accept);
    } finally {
      setRespondingId(null);
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--canvas)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-colors cursor-pointer"
        aria-label={ariaLabel}
        aria-expanded={isOpen}
      >
        <Bell className="w-4 h-4" />
        {totalCount > 0 && (
          <span
            data-testid="notification-badge"
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[var(--accent)] text-white text-[10px] font-bold tabular-nums rounded-full flex items-center justify-center shadow-xs"
          >
            {totalCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          data-testid="notification-dropdown"
          className="absolute right-0 mt-2 w-[min(22rem,calc(100vw-1.5rem))] sm:w-96 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-lg z-50 overflow-hidden text-sm"
        >
          <div className="px-4 py-3 border-b border-[var(--line)] flex items-center justify-between bg-[var(--canvas)]/60">
            <div className="flex items-center gap-2">
              {insights.length > 0 ? (
                <BellRing className="w-4 h-4 text-[var(--accent)]" />
              ) : (
                <Users className="w-4 h-4 text-[var(--accent)]" />
              )}
              <span className="font-semibold text-[var(--ink)]">
                {insights.length > 0 ? 'Notifications' : 'Team Invitations'}
              </span>
            </div>
            {totalCount > 0 && (
              <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-semibold">
                {totalCount} active
              </span>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[var(--line)]">
            {insights.length > 0 && (
              <div className="bg-[var(--canvas)]/30">
                <div className="px-4 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Timeline &amp; Priority
                </div>
                {insights.map((insight) => {
                  const { label, className, Icon } = URGENCY_STYLES[insight.urgency];
                  return (
                    <div key={insight.id} className="px-4 py-3 hover:bg-[var(--canvas)]/40 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide shrink-0 ${className}`}
                          >
                            <Icon className="w-3 h-3" />
                            {label}
                          </span>
                          <h4 className="font-semibold text-[var(--ink)] text-sm truncate" title={insight.title}>
                            {insight.title}
                          </h4>
                        </div>
                      </div>
                      <p className="text-xs text-[var(--muted)] mt-1 leading-relaxed">{insight.reason}</p>
                      <div className="mt-2 flex items-center justify-end gap-2">
                        {onDismissNotification && (
                          <button
                            type="button"
                            onClick={() => onDismissNotification(insight)}
                            className="px-2.5 py-1 rounded-md border border-[var(--line)] text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--canvas)] transition-colors cursor-pointer"
                          >
                            Dismiss
                          </button>
                        )}
                        {onOpenTask && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsOpen(false);
                              onOpenTask(insight.targetTaskId);
                            }}
                            className="px-2.5 py-1 rounded-md bg-[var(--accent)] text-white text-xs font-medium hover:opacity-95 transition-opacity cursor-pointer"
                          >
                            Open task
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {pendingCount > 0 && insights.length > 0 && (
              <div className="px-4 pt-2.5 pb-1 bg-[var(--canvas)]/30 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Team Invitations
              </div>
            )}

            {totalCount === 0 ? (
              <div className="p-6 text-center text-[var(--muted)]">
                <p className="text-sm">Nothing needs attention</p>
                <p className="text-xs text-[var(--faint)] mt-1">
                  Urgent deadlines and team invitations will appear here.
                </p>
              </div>
            ) : (
              pendingCount > 0 && invitations.map((inv) => {
                const isProcessing = respondingId === inv.id;
                return (
                  <div key={inv.id} className="p-4 hover:bg-[var(--canvas)]/40 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-semibold text-[var(--ink)] text-sm">{inv.teamName}</h4>
                        <p className="text-xs text-[var(--muted)] mt-0.5">
                          Invited by <span className="font-medium text-[var(--ink)]">{inv.inviterName}</span> ({inv.inviterEmail})
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={isProcessing || isLoading}
                        onClick={() => handleAction(inv.id, false)}
                        className="px-3 py-1.5 rounded-md border border-[var(--line)] text-xs font-medium text-[var(--muted)] hover:text-[var(--red)] hover:border-[var(--red)]/30 hover:bg-[var(--red-soft)] transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                      <button
                        type="button"
                        disabled={isProcessing || isLoading}
                        onClick={() => handleAction(inv.id, true)}
                        className="px-3 py-1.5 rounded-md bg-[var(--accent)] text-white text-xs font-medium hover:opacity-95 shadow-2xs transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isProcessing ? 'Accepting...' : 'Accept'}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
