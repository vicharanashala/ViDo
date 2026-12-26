import React from 'react';
import { ArrowUpRight, Copy } from 'lucide-react';
import type { SampleTask } from '../../data/sampleTasks';
import type { SimilarTaskPair } from '../../data/similarTasks';

export interface SimilarTasksCardProps {
  pair: SimilarTaskPair;
  onOpenTask: (task: SampleTask) => void;
  onKeepBoth: (pairKey: string) => void;
}

export const SimilarTasksCard: React.FC<SimilarTasksCardProps> = ({ pair, onOpenTask, onKeepBoth }) => (
  <aside
    role="status"
    aria-live="polite"
    aria-label="Similar tasks alert"
    className="pointer-events-auto shrink-0 rounded-2xl border border-[var(--line-strong)] bg-[var(--surface)] p-4 shadow-xl animate-in fade-in slide-in-from-bottom-3"
  >
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--amber-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--amber)]">
      <Copy className="h-3 w-3" aria-hidden="true" />
      Similar tasks
    </span>
    <p className="mt-2 text-[13px] text-[var(--muted)]">These two look alike. Open one to edit or delete it.</p>

    <div className="mt-2 space-y-1.5">
      {[pair.first, pair.second].map((task) => (
        <button
          key={task.id}
          type="button"
          aria-label={`Open similar task: ${task.title}, due ${task.dueDate}`}
          onClick={() => onOpenTask(task)}
          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-left transition-colors hover:bg-[var(--surface-hover)]"
        >
          <span className="min-w-0">
            <span className="block break-words text-[13px] font-semibold text-[var(--ink)]">{task.title}</span>
            <span className="block text-[11px] text-[var(--muted)]">
              Due {task.dueDate}
              {task.dueTime ? ` at ${task.dueTime}` : ''}
            </span>
          </span>
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" aria-hidden="true" />
        </button>
      ))}
    </div>

    <button
      type="button"
      onClick={() => onKeepBoth(pair.pairKey)}
      className="mt-3 cursor-pointer rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-hover)]"
    >
      Keep both
    </button>
  </aside>
);
