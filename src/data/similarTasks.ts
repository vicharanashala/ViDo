/**
 * Pure rules for spotting active tasks that look like accidental duplicates.
 * Offline and deterministic: titles are compared word by word, tolerating word
 * order, small typos, and shared word stems ("renew" / "renewal").
 */
import type { SampleTask } from './sampleTasks';
import { END_OF_DAY_TIME } from './taskDeadline';

export interface SimilarTaskPair {
  first: SampleTask;
  second: SampleTask;
  /** Identifies the two tasks and their titles, so renaming one re-checks the pair. */
  pairKey: string;
  /** Share of matching words, from 0 to 1. */
  score: number;
}

interface Candidate {
  task: SampleTask;
  words: string[];
  title: string;
}

const STOP_WORDS = new Set(['a', 'an', 'the', 'to', 'for', 'and', 'of', 'on', 'in', 'at', 'with', 'my']);
const MAX_DAYS_APART = 7;
/** Same-title groups this large are treated as a repeating routine. */
const ROUTINE_SIZE = 3;
/** One title contains every word of the other: "Review budget" / "Review Q4 budget". */
const CONTAINED_SCORE = 0.5;
/** Each title has a word the other lacks: "Buy milk" / "Buy eggs". */
const DIFFERING_SCORE = 0.8;

function toWords(title: string): string[] {
  const words = title
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((word) => word && !STOP_WORDS.has(word));
  return [...new Set(words)].sort();
}

/** True when the words are equal after at most one insertion, deletion, or substitution. */
function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}

function wordsMatch(a: string, b: string): boolean {
  if (a === b) return true;
  // Short words and anything with a digit ("Q3" / "Q4") must match exactly.
  if (Math.min(a.length, b.length) < 5 || /\d/.test(a + b)) return false;
  return a.startsWith(b) || b.startsWith(a) || withinOneEdit(a, b);
}

function scoreWords(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  const unmatched = [...long];
  let matched = 0;
  for (const word of short) {
    const exact = unmatched.indexOf(word);
    const index = exact >= 0 ? exact : unmatched.findIndex((other) => wordsMatch(word, other));
    if (index < 0) continue;
    unmatched.splice(index, 1);
    matched++;
  }

  const score = matched / long.length;
  if (matched === long.length) return score;
  if (matched === short.length) {
    // A lone shared word ("Report" / "Report sick leave") is too weak a signal.
    return matched >= 2 && score >= CONTAINED_SCORE ? score : 0;
  }
  const numbersDiffer = short.some((w) => /\d/.test(w) && !long.includes(w)) && long.some((w) => /\d/.test(w) && !short.includes(w));
  return !numbersDiffer && score >= DIFFERING_SCORE ? score : 0;
}

export function getTitleSimilarity(a: string, b: string): number {
  return scoreWords(toWords(a), toWords(b));
}

function daysApart(a: string, b: string): number {
  return Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
}

function hasChosenTime(task: SampleTask): boolean {
  return Boolean(task.dueTime) && task.dueTime !== END_OF_DAY_TIME;
}

function getPairKey(a: Candidate, b: Candidate): string {
  return JSON.stringify([
    [a.task.id, a.title],
    [b.task.id, b.title],
  ].sort((x, y) => (x[0] < y[0] ? -1 : 1)));
}

/** The closest-matching pair of active tasks that the user has not chosen to keep. */
export function findSimilarTaskPair(tasks: SampleTask[], keptKeys: ReadonlySet<string>): SimilarTaskPair | null {
  const candidates: Candidate[] = tasks
    .filter((task) => task.state === 'active' && !task.isArchived && !/\bRepeats:/i.test(task.description ?? ''))
    .map((task) => {
      const words = toWords(task.title);
      return { task, words, title: words.join(' ') };
    });

  const titleCounts = new Map<string, number>();
  for (const { title } of candidates) titleCounts.set(title, (titleCounts.get(title) ?? 0) + 1);

  let best: SimilarTaskPair | null = null;
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const a = candidates[i];
      const b = candidates[j];
      if (!(daysApart(a.task.dueDate, b.task.dueDate) <= MAX_DAYS_APART)) continue;
      if (a.title === b.title) {
        if (titleCounts.get(a.title)! >= ROUTINE_SIZE) continue;
        // Same title booked at two chosen times is deliberate, such as "Take medicine".
        if (hasChosenTime(a.task) && hasChosenTime(b.task)) continue;
      }
      const score = scoreWords(a.words, b.words);
      if (score === 0 || (best && score <= best.score)) continue;
      const pairKey = getPairKey(a, b);
      if (keptKeys.has(pairKey)) continue;
      best = { first: a.task, second: b.task, pairKey, score };
    }
  }
  return best;
}
