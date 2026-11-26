/**
 * Pure, deterministic text normalization for title comparison.
 */

import { canonicalizePhrases, canonicalizeToken } from './synonyms';

const STOP_WORDS = new Set(['the', 'a', 'an', 'to', 'for', 'and', 'at']);

// Clock times describe when an errand happens, not what the errand is.
// Stripping them lets "at 3:00PM" and "at 4:00 PM" compare on the task itself.
const TIME_EXPRESSION = /\b(?:\d{1,2}:\d{2}(?:\s*(?:am|pm))?|\d{1,2}\s*(?:am|pm))\b/gi;

/** Lowercases, removes clock times and punctuation, and collapses whitespace. */
export function normalizeText(text: string): string {
  const cleaned = text
    .toLowerCase()
    .replace(TIME_EXPRESSION, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return canonicalizePhrases(cleaned);
}

/** Small rule-based suffix normalizer for common English word forms. */
export function stemToken(token: string): string {
  if (token.endsWith('ies')) return `${token.slice(0, -3)}y`;
  if (token.endsWith('s')) return token.slice(0, -1);
  if (token.endsWith('al')) return token.slice(0, -2);
  if (token.endsWith('ing')) return token.slice(0, -3);
  if (token.endsWith('ed')) return token.slice(0, -2);
  return token;
}

function comparableTokens(title: string, applySynonyms: boolean): string[] {
  return normalizeText(title)
    .split(' ')
    .filter(Boolean)
    .filter((token) => !STOP_WORDS.has(token))
    .map((token) => {
      const stemmed = stemToken(token);
      return applySynonyms ? canonicalizeToken(stemmed) : stemmed;
    });
}

/** Produces the canonical token set used for exact, overlap, and concept scoring. */
export function tokenize(title: string): string[] {
  return comparableTokens(title, true);
}

/** Produces surface-form tokens so typo detection still works across aliases. */
export function tokenizeWithoutSynonyms(title: string): string[] {
  return comparableTokens(title, false);
}
