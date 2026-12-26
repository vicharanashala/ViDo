import React from 'react';
import { AlarmClock, ArrowUpRight, Check, X } from 'lucide-react';
import type { SampleTask } from '../../data/sampleTasks';
import { formatMinutes, type TightDeadline } from '../../data/tightDeadline';

export interface TightDeadlineCardProps {
  alert: TightDeadline;
  onOpenTask: (task: SampleTask) => void;
  onMarkDone: (task: SampleTask) => void;
  onDismiss: (slotKey: string) => void;
}

export const TightDeadlineCard: React.FC<TightDeadlineCardProps> = ({ alert, onOpenTask, onMarkDone, onDismiss }) => {
  const { task, slotKey, level, neededMinutes, freeMinutes } = alert;
  const isShort = level === 'short';
  const deadline = `${task.dueDate}${task.dueTime ? ` at ${task.dueTime}` : ''}`;

  return (
    <aside
      role="status"
      aria-live="polite"
      aria-label="Tight deadline alert"
      className="pointer-events-auto shrink-0 overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-[var(--surface)] p-4 shadow-xl animate-in fade-in slide-in-from-bottom-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
            isShort ? 'bg-[var(--red-soft)] text-[var(--red)]' : 'bg-[var(--amber-soft)] text-[var(--amber)]'
          }`}
        >
          <AlarmClock className="h-3 w-3" aria-hidden="true" />
          {isShort ? 'Not enough time' : 'Tight deadline'}
        </span>
        <button
          type="button"
          aria-label="Dismiss tight deadline alert"
          onClick={() => onDismiss(slotKey)}
          className="shrink-0 cursor-pointer rounded-lg p-1 text-[var(--faint)] transition-colors hover:bg-[var(--canvas)] hover:text-[var(--ink)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2 break-words text-[13px] font-semibold text-[var(--ink)]">{task.title}</p>
      <p className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">
        Needs {formatMinutes(neededMinutes)}. You have {formatMinutes(freeMinutes)} free before it is due ({deadline}).
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onOpenTask(task)}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--surface)] transition-opacity hover:opacity-90"
        >
          <span>Open task</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onMarkDone(task)}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-hover)]"
        >
          <Check className="h-3.5 w-3.5" />
          <span>Mark done</span>
        </button>
      </div>
    </aside>
  );
};
