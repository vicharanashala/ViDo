/**
 * Framework-free shapes used by the deterministic duplicate detector.
 *
 * This module never imports React, Firebase, or any external library.
 */

export interface TaskCandidate {
  id: string;
  title: string;
  dueDate?: string;
  category?: string;
  state?: 'active' | 'completed';
  isArchived?: boolean;
}

export type MatchReason =
  | 'exact-title'
  | 'contained-title'
  | 'token-overlap'
  | 'edit-distance'
  | 'same-errand'
  | 'same-due-date'
  | 'same-category';

export interface DuplicateMatch {
  taskId: string;
  title: string;
  dueDate?: string;
  score: number;
  reasons: MatchReason[];
}

export interface DetectOptions {
  /** Minimum cumulative score required to surface a warning. Defaults to 0.70. */
  threshold?: number;
}
