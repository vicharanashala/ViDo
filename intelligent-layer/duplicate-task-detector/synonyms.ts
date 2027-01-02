/**
 * Curated synonym registry for the deterministic duplicate detector.
 *
 * This is local static data, not an external package. Every term in a group
 * resolves to the first term in that group, so canonicalization stays stable
 * and explainable.
 */

export type SynonymGroup = readonly string[];

export interface PhraseAlias {
  readonly phrase: string;
  readonly canonical: string;
}

export const SYNONYM_GROUPS = [
  ['veterinary', 'vet', 'veterinarian'],
  ['pet', 'dog', 'cat', 'puppy', 'kitten'],
  ['budget', 'finance', 'allocation'],
  ['meeting', 'call', 'sync', 'standup'],
  ['appointment', 'checkup', 'visit'],
  ['review', 'audit', 'inspect'],
  ['report', 'summary', 'recap'],
  ['purchase', 'buy', 'shop'],
  ['clean', 'tidy'],
  ['repair', 'fix', 'maintenance'],
  ['submit', 'send'],
  ['prepare', 'prep'],
  ['document', 'doc', 'documentation'],
  ['invoice', 'bill'],
  ['deadline', 'duedate'],
] as const;

export const PHRASE_ALIASES = [
  { phrase: 'animal doctor', canonical: 'veterinary' },
  { phrase: 'hand in', canonical: 'submit' },
  { phrase: 'turn in', canonical: 'submit' },
  { phrase: 'get ready', canonical: 'prepare' },
  { phrase: 'due date', canonical: 'deadline' },
] as const;

const SYNONYM_LOOKUP = new Map<string, string>();

for (const group of SYNONYM_GROUPS) {
  const canonical = group[0];
  for (const term of group) {
    SYNONYM_LOOKUP.set(term, canonical);
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Longest phrases first so "animal doctor" wins before any shorter overlap.
const COMPILED_PHRASE_ALIASES = [...PHRASE_ALIASES]
  .sort((left, right) => right.phrase.length - left.phrase.length)
  .map(({ phrase, canonical }) => ({
    pattern: new RegExp(`\\b${escapeRegExp(phrase)}\\b`, 'g'),
    canonical,
  }));

/** Resolves one token to its group's canonical term. */
export function canonicalizeToken(token: string): string {
  return SYNONYM_LOOKUP.get(token) ?? token;
}

/** Replaces multi-word aliases before tokenization. */
export function canonicalizePhrases(text: string): string {
  return COMPILED_PHRASE_ALIASES.reduce(
    (result, alias) => result.replace(alias.pattern, alias.canonical),
    text
  )
    .replace(/\s+/g, ' ')
    .trim();
}

/** Reports terms that appear in more than one group. */
export function getDuplicateSynonymTerms(
  groups: readonly (readonly string[])[] = SYNONYM_GROUPS
): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();

  for (const group of groups) {
    for (const term of group) {
      if (seen.has(term)) duplicates.add(term);
      seen.add(term);
    }
  }

  return [...duplicates];
}
