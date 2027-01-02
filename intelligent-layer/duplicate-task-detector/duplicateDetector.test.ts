import { describe, expect, it } from 'vitest';
import { detectDuplicates } from './detectDuplicates';
import {
  CONCEPT_SIMILARITY,
  containment,
  editSimilarity,
  jaccard,
  levenshtein,
  scoreMatch,
} from './scoring';
import { normalizeText, stemToken, tokenize, tokenizeWithoutSynonyms } from './normalize';
import { findErrandConcept } from './concepts';
import {
  PHRASE_ALIASES,
  SYNONYM_GROUPS,
  canonicalizePhrases,
  canonicalizeToken,
  getDuplicateSynonymTerms,
} from './synonyms';
import type { TaskCandidate } from './types';

const task = (overrides: Partial<TaskCandidate> & { id: string; title: string }): TaskCandidate => ({
  state: 'active',
  ...overrides,
});

describe('duplicate task detector — normalization', () => {
  it('lowercases, strips punctuation, and collapses whitespace', () => {
    expect(normalizeText('  The, Q4!   Budget  ')).toBe('the q4 budget');
  });

  it('drops stop words and normalizes common word forms', () => {
    expect(tokenize('Renew the vehicle registrations')).toEqual(['renew', 'vehicle', 'registration']);
  });

  it('removes clock times so the errand itself remains comparable', () => {
    expect(normalizeText('Take pet to vet at 3:00PM')).toBe('take pet to vet at');
    expect(normalizeText('Veterinary visit for dog at 4:00 PM')).toBe('veterinary visit for dog at');
    expect(normalizeText('Pay bill at 9 am')).toBe('pay bill at');
  });

  it('canonicalizes curated aliases and plural forms', () => {
    expect(tokenize('Take dog to the vet')).toEqual(['take', 'pet', 'veterinary']);
    expect(tokenize('Take dogs to veterinarians')).toEqual(['take', 'pet', 'veterinary']);
    expect(tokenize('Walk the puppy')).toEqual(['walk', 'pet']);
  });

  it('uses the shared registry for broader task domains', () => {
    expect(tokenize('Review the finances')).toEqual(['review', 'budget']);
    expect(tokenize('Send the docs')).toEqual(['submit', 'document']);
  });

  it('keeps surface tokens available for typo comparisons', () => {
    expect(tokenizeWithoutSynonyms('Take dog to the vet')).toEqual(['take', 'dog', 'vet']);
  });

  it('applies multi-word aliases from the registry', () => {
    expect(canonicalizePhrases('hand in the report')).toBe('submit the report');
    expect(normalizeText('See an animal doctor')).toBe('see an veterinary');
    expect(tokenize('Hand in the report')).toEqual(['submit', 'report']);
  });

  it('covers every deterministic suffix rule', () => {
    expect(stemToken('policies')).toBe('policy');
    expect(stemToken('tasks')).toBe('task');
    expect(stemToken('renewal')).toBe('renew');
    expect(stemToken('reviewing')).toBe('review');
    expect(stemToken('reviewed')).toBe('review');
    expect(stemToken('budget')).toBe('budget');
  });
});

describe('duplicate task detector — synonym registry', () => {
  it('exposes curated groups and phrase aliases for easy extension', () => {
    expect(SYNONYM_GROUPS.some((group) => (group as readonly string[]).includes('veterinary'))).toBe(true);
    expect(PHRASE_ALIASES.some((alias) => alias.phrase === 'animal doctor')).toBe(true);
    expect(canonicalizeToken('vet')).toBe('veterinary');
    expect(canonicalizeToken('unlisted')).toBe('unlisted');
  });

  it('reports terms that would resolve to more than one canonical meaning', () => {
    expect(getDuplicateSynonymTerms()).toEqual([]);
    expect(getDuplicateSynonymTerms([['a', 'b'], ['b', 'c'], ['c']])).toEqual(['b', 'c']);
  });
});

describe('duplicate task detector — errand concepts', () => {
  it('matches a curated concept when all canonical tokens are present', () => {
    expect(findErrandConcept(['take', 'pet', 'veterinary'])).toBe('pet-veterinary-visit');
  });

  it('does not match when a required token is missing', () => {
    expect(findErrandConcept(['pet'])).toBeUndefined();
    expect(findErrandConcept([])).toBeUndefined();
  });
});

describe('duplicate task detector — scoring primitives', () => {
  it('computes Levenshtein distance including identical and empty inputs', () => {
    expect(levenshtein('same', 'same')).toBe(0);
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('abc', '')).toBe(3);
    expect(levenshtein('cat', 'cut')).toBe(1);
    expect(levenshtein('cat', 'dog')).toBe(3);
  });

  it('expresses edit distance as a bounded similarity', () => {
    expect(editSimilarity('', '')).toBe(0);
    expect(editSimilarity('', 'abc')).toBe(0);
    expect(editSimilarity('dentist chekup', 'dentist checkup')).toBeCloseTo(0.933, 3);
  });

  it('computes Jaccard overlap and guards empty token sets', () => {
    expect(jaccard([], ['a'])).toBe(0);
    expect(jaccard(['a'], [])).toBe(0);
    expect(jaccard(['a', 'b'], ['a', 'c'])).toBeCloseTo(1 / 3);
  });

  it('computes containment in both directions and guards empty token sets', () => {
    expect(containment([], ['a'])).toBe(0);
    expect(containment(['a'], [])).toBe(0);
    expect(containment(['a', 'b'], ['a'])).toBe(1);
    expect(containment(['a', 'b'], ['a', 'c'])).toBe(0.5);
  });
});

describe('duplicate task detector — scoreMatch', () => {
  it('returns 1.0 for a normalized exact title match', () => {
    const result = scoreMatch(
      { id: 'draft', title: '  Review the Q4 Budget  ' },
      task({ id: 't1', title: 'review Q4 budget' })
    );
    expect(result.score).toBe(1);
    expect(result.reasons).toEqual(['exact-title']);
  });

  it('detects a short title fully contained in a longer scheduled task and caps boosts', () => {
    const result = scoreMatch(
      {
        id: 'draft',
        title: 'Review Q4 Budget',
        dueDate: '2026-11-17',
        category: 'work',
      },
      task({
        id: 't1',
        title: 'Review Q4 Budget & Resource Allocations',
        dueDate: '2026-11-17',
        category: 'work',
      })
    );
    expect(result.score).toBe(1);
    expect(result.reasons).toEqual([
      'contained-title',
      'same-due-date',
      'same-category',
    ]);
  });

  it('detects reordered words through token overlap', () => {
    const result = scoreMatch(
      { id: 'draft', title: 'Renew vehicle registration' },
      task({ id: 't1', title: 'Vehicle registration renewal' })
    );
    expect(result.score).toBe(1);
    expect(result.reasons).toContain('contained-title');
  });

  it('detects a partial overlap without containment', () => {
    const result = scoreMatch(
      { id: 'draft', title: 'Review Q4 Budget' },
      task({ id: 't1', title: 'Review Q3 Budget' })
    );
    expect(result.score).toBeGreaterThanOrEqual(0.7);
    expect(result.reasons).toContain('token-overlap');
    expect(result.reasons).toContain('edit-distance');
  });

  it('detects typos through normalized edit distance', () => {
    const result = scoreMatch(
      { id: 'draft', title: 'Dentist chekup' },
      task({ id: 't1', title: 'Dentist checkup' })
    );
    expect(result.score).toBeCloseTo(0.933, 3);
    expect(result.reasons).toEqual(['edit-distance']);
  });

  it('flags the same errand with different wording and clock times', () => {
    const result = scoreMatch(
      { id: 'draft', title: 'take pet to vet at 3:00PM' },
      task({ id: 't1', title: 'veterinary visit for dog at 4:00 PM' })
    );
    expect(result.score).toBe(CONCEPT_SIMILARITY);
    expect(result.reasons).toContain('same-errand');
  });

  it('does not apply an errand concept when only one side matches it', () => {
    const result = scoreMatch(
      { id: 'draft', title: 'take pet to vet at 3:00PM' },
      task({ id: 't1', title: 'Book dentist appointment' })
    );
    expect(result.reasons).not.toContain('same-errand');
    expect(result.score).toBeLessThan(0.7);
  });

  it('returns zero when either title has no comparable tokens', () => {
    expect(scoreMatch({ id: 'draft', title: '   ' }, task({ id: 't1', title: 'Review' })).score).toBe(0);
    expect(scoreMatch({ id: 'draft', title: 'Review' }, task({ id: 't1', title: 'The and to' })).score).toBe(0);
  });

  it('applies contextual boosts only when both sides provide matching values', () => {
    const withBoost = scoreMatch(
      { id: 'draft', title: 'Review Q4 Budget', dueDate: '2026-11-17', category: 'work' },
      task({ id: 't1', title: 'Review Q4 Expenses', dueDate: '2026-11-17', category: 'work' })
    );
    const candidateMissing = scoreMatch(
      { id: 'draft', title: 'Review Q4 Budget' },
      task({ id: 't1', title: 'Review Q4 Expenses', dueDate: '2026-11-17', category: 'work' })
    );
    const taskMissing = scoreMatch(
      { id: 'draft', title: 'Review Q4 Budget', dueDate: '2026-11-17', category: 'work' },
      task({ id: 't1', title: 'Review Q4 Expenses' })
    );
    const bothDifferent = scoreMatch(
      { id: 'draft', title: 'Review Q4 Budget', dueDate: '2026-11-17', category: 'work' },
      task({ id: 't1', title: 'Review Q4 Expenses', dueDate: '2026-11-18', category: 'personal' })
    );

    expect(withBoost.score).toBeGreaterThan(bothDifferent.score);
    expect(withBoost.reasons).toContain('same-due-date');
    expect(withBoost.reasons).toContain('same-category');
    expect(candidateMissing.score).toBe(bothDifferent.score);
    expect(taskMissing.score).toBe(bothDifferent.score);
  });
});

describe('duplicate task detector — detectDuplicates', () => {
  const draft = { id: 'draft', title: 'Review Q4 Budget' };

  it('excludes completed and archived tasks and sorts by confidence', () => {
    const matches = detectDuplicates(draft, [
      task({ id: 'completed', title: 'Review Q4 Budget', state: 'completed' }),
      task({ id: 'archived', title: 'Review Q4 Budget', isArchived: true }),
      task({ id: 'unrelated', title: 'Book dentist appointment' }),
      task({ id: 'active', title: 'Review Q4 Budget' }),
    ]);

    expect(matches.map((match) => match.taskId)).toEqual(['active']);
    expect(matches[0].title).toBe('Review Q4 Budget');
  });

  it('honours the default threshold and an explicitly supplied threshold', () => {
    const tasks = [task({ id: 'typo', title: 'Dentist checkup' })];
    const candidate = { id: 'draft', title: 'Dentist chekup' };

    expect(detectDuplicates(candidate, tasks)).toHaveLength(1);
    expect(detectDuplicates(candidate, tasks, { threshold: 0.99 })).toHaveLength(0);
  });

  it('flags the same errand expressed with different wording', () => {
    const matches = detectDuplicates(
      { id: 'draft', title: 'take pet to vet at 3:00PM' },
      [task({ id: 'existing', title: 'veterinary visit for dog at 4:00 PM' })]
    );

    expect(matches.map((match) => match.taskId)).toEqual(['existing']);
    expect(matches[0].score).toBe(CONCEPT_SIMILARITY);
  });
});
