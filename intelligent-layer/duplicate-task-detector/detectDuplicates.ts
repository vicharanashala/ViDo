/**
 * Entry point: finds duplicate warnings for a drafted task.
 *
 * Only active, non-archived tasks are considered. Results are sorted by
 * descending confidence and never mutate the supplied inputs.
 */

import { scoreMatch } from './scoring';
import type { DetectOptions, DuplicateMatch, TaskCandidate } from './types';

export function detectDuplicates(
  candidate: TaskCandidate,
  tasks: TaskCandidate[],
  options: DetectOptions = {}
): DuplicateMatch[] {
  const threshold = options.threshold ?? 0.7;

  return tasks
    .filter((task) => task.state !== 'completed' && !task.isArchived)
    .map((task) => scoreMatch(candidate, task))
    .filter((match) => match.score >= threshold)
    .sort((left, right) => right.score - left.score);
}
