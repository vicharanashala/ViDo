import { addDays, toDateKey } from './taskDates';
import type { MoodWord } from './journalTypes';

export const NIGHT_START_HOUR = 21;
export const NIGHT_END_HOUR = 9;
export const AUTO_POPUP_END_HOUR = 23;
export const PAUSE_AFTER_SKIPPED_NIGHTS = 3;
export const PAUSE_DAYS = 7;

export interface PromptState {
  answeredDateKeys: string[];
  deferredDateKeys: string[];
  missedDateKeys?: string[];
  pausedUntil?: string | null;
}

export type NightlyPromptKind = 'sheet' | 'quiet' | 'none';

export interface NightlyPrompt {
  kind: NightlyPromptKind;
  dateKey?: string;
  reason?: 'daytime' | 'answered' | 'paused';
  /** The sheet may open by itself only between 21:00 and 23:00. */
  autoOpen: boolean;
}

/** The evening that the current moment belongs to, or null during the day. */
export function reviewDateKey(now: Date): string | null {
  const hour = now.getHours();
  if (hour >= NIGHT_START_HOUR) return toDateKey(now);
  if (hour < NIGHT_END_HOUR) return toDateKey(addDays(now, -1));
  return null;
}

export interface NightlyPromptOptions {
  /**
   * A night deferred earlier only quiets the current session; a fresh app open
   * may ask again. Set true to treat a deferral as still due.
   */
  ignoreDeferrals?: boolean;
}

export function nightlyPrompt(
  now: Date,
  state: PromptState,
  options: NightlyPromptOptions = {}
): NightlyPrompt {
  const hour = now.getHours();
  const autoOpen = hour >= NIGHT_START_HOUR && hour < AUTO_POPUP_END_HOUR;
  const dateKey = reviewDateKey(now);
  if (!dateKey) return { kind: 'none', reason: 'daytime', autoOpen: false };
  if (state.answeredDateKeys.includes(dateKey)) {
    return { kind: 'none', dateKey, reason: 'answered', autoOpen: false };
  }
  if (state.pausedUntil && dateKey <= state.pausedUntil) {
    return { kind: 'none', dateKey, reason: 'paused', autoOpen: false };
  }
  if (!options.ignoreDeferrals && state.deferredDateKeys.includes(dateKey)) {
    return { kind: 'quiet', dateKey, autoOpen: false };
  }
  return { kind: 'sheet', dateKey, autoOpen };
}

/** Pause prompting for a week after three nights in a row go unanswered. */
export function pauseUntilAfterSkips(
  skippedDateKeys: string[],
  answeredDateKeys: string[],
  now: Date
): string | null {
  const answered = new Set(answeredDateKeys);
  const skipped = new Set(skippedDateKeys);
  let consecutive = 0;
  let cursor = addDays(now, -1);
  while (consecutive < PAUSE_AFTER_SKIPPED_NIGHTS) {
    const key = toDateKey(cursor);
    if (answered.has(key)) break;
    if (!skipped.has(key)) break;
    consecutive += 1;
    cursor = addDays(cursor, -1);
  }
  return consecutive >= PAUSE_AFTER_SKIPPED_NIGHTS ? toDateKey(addDays(now, PAUSE_DAYS)) : null;
}

/** The first date the user ever answered or deferred the evening review. */
export function firstEngagedDateKey(state: PromptState): string | undefined {
  return [...state.answeredDateKeys, ...state.deferredDateKeys].sort()[0];
}

/**
 * Nights to log as missed when the workspace opens. Empty before the first
 * engagement, so a fresh workspace is never judged for nights it never saw.
 */
export function missedNightsToMark(now: Date, state: PromptState, days = 7): string[] {
  const firstEngaged = firstEngagedDateKey(state);
  if (!firstEngaged) return [];
  const answered = new Set(state.answeredDateKeys);
  const deferred = new Set(state.deferredDateKeys);
  const missed: string[] = [];
  for (let offset = 1; offset <= days; offset += 1) {
    const day = addDays(now, -offset);
    const key = toDateKey(day);
    if (key < firstEngaged) continue;
    if (answered.has(key) || deferred.has(key)) continue;
    if (state.pausedUntil && key <= state.pausedUntil) continue;
    const closeAt = addDays(day, 1);
    closeAt.setHours(9, 0, 0, 0);
    if (now >= closeAt) missed.push(key);
  }
  return missed;
}

const FOLLOW_UPS: Record<MoodWord, string[]> = {
  calm: ['What went well enough to keep?', 'What would you repeat tomorrow?'],
  steady: ['What kept the day steady?', 'What would you repeat tomorrow?'],
  stretched: ['What felt heavier than planned?', 'What could you cut tomorrow?'],
  heavy: ['Which task took the most out of you?', 'What needs to be smaller tomorrow?'],
  drained: ['What drained the most today?', 'What can wait until tomorrow?'],
  mixed: ['Which part of the day felt steady?', 'Which part took the most?'],
};

export function followUpQuestions(mood: MoodWord): string[] {
  return [...FOLLOW_UPS[mood]];
}

export const TIME_CHIPS = [10, 30, 60, 90, 120];
