/**
 * Explainable scoring primitives for duplicate title detection.
 *
 * No randomness, no network, no model inference: the same inputs always
 * produce the same output.
 */

import { tokenize, tokenizeWithoutSynonyms } from './normalize';
import { findErrandConcept } from './concepts';
import type { DuplicateMatch, MatchReason, TaskCandidate } from './types';

/** Fixed confidence for a curated "same errand" rule match. */
export const CONCEPT_SIMILARITY = 0.85;

/** Classic two-row Levenshtein edit distance. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  let current = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const substitution = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + substitution
      );
    }
    [previous, current] = [current, previous];
  }

  return previous[b.length];
}

/** Edit distance expressed as a 0..1 similarity. */
export function editSimilarity(a: string, b: string): number {
  const longest = Math.max(a.length, b.length);
  if (longest === 0) return 0;
  return 1 - levenshtein(a, b) / longest;
}

/** Token overlap independent of word order. */
export function jaccard(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;

  const setA = new Set(a);
  const setB = new Set(b);
  let shared = 0;
  for (const token of setA) {
    if (setB.has(token)) shared += 1;
  }
  return shared / (setA.size + setB.size - shared);
}

/** How completely the smaller token set is contained in the larger one. */
export function containment(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;

  const setA = new Set(a);
  const setB = new Set(b);
  let shared = 0;
  for (const token of setA) {
    if (setB.has(token)) shared += 1;
  }
  return shared / Math.min(setA.size, setB.size);
}

/**
 * Scores one candidate against one task. Context boosts are additive but the
 * final score is capped at 1.0 so an exact match remains the ceiling.
 */
export function scoreMatch(candidate: TaskCandidate, task: TaskCandidate): DuplicateMatch {
  const draftTokens = tokenize(candidate.title);
  const taskTokens = tokenize(task.title);

  if (!draftTokens.length || !taskTokens.length) {
    return { taskId: task.id, title: task.title, dueDate: task.dueDate, score: 0, reasons: [] };
  }

  const draftText = draftTokens.join(' ');
  const taskText = taskTokens.join(' ');
  const draftSurfaceText = tokenizeWithoutSynonyms(candidate.title).join(' ');
  const taskSurfaceText = tokenizeWithoutSynonyms(task.title).join(' ');

  if (draftText === taskText) {
    return {
      taskId: task.id,
      title: task.title,
      dueDate: task.dueDate,
      score: 1,
      reasons: ['exact-title'],
    };
  }

  const draftConcept = findErrandConcept(draftTokens);
  const taskConcept = findErrandConcept(taskTokens);
  const sameErrand = Boolean(
    draftConcept && taskConcept && draftConcept === taskConcept
  );

  const contained = containment(draftTokens, taskTokens);
  const overlap = jaccard(draftTokens, taskTokens);
  const edit = Math.max(
    editSimilarity(draftText, taskText),
    editSimilarity(draftSurfaceText, taskSurfaceText)
  );
  const conceptSimilarity = sameErrand ? CONCEPT_SIMILARITY : 0;
  const lexical = Math.max(contained, overlap, edit, conceptSimilarity);

  const reasons: MatchReason[] = [];
  if (sameErrand) reasons.push('same-errand');
  if (contained === 1) reasons.push('contained-title');
  else if (overlap >= 0.5) reasons.push('token-overlap');
  if (edit >= 0.7) reasons.push('edit-distance');

  let boost = 0;
  if (candidate.dueDate && task.dueDate && candidate.dueDate === task.dueDate) {
    boost += 0.1;
    reasons.push('same-due-date');
  }
  if (candidate.category && task.category && candidate.category === task.category) {
    boost += 0.05;
    reasons.push('same-category');
  }

  return {
    taskId: task.id,
    title: task.title,
    dueDate: task.dueDate,
    score: Math.min(1, Number((lexical + boost).toFixed(3))),
    reasons,
  };
}
