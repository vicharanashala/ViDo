/**
 * Deterministic "same errand, different wording" rules.
 *
 * Each rule lists canonical tokens that must all be present. Tokens come from
 * normalize.ts, so aliases such as dog -> pet and vet -> veterinary are
 * already applied before this module sees the title.
 */

export interface ErrandConceptRule {
  key: string;
  requires: readonly string[];
}

export const ERRAND_CONCEPT_RULES: readonly ErrandConceptRule[] = [
  { key: 'pet-veterinary-visit', requires: ['pet', 'veterinary'] },
];

/** Returns the first matching errand concept, or undefined when none match. */
export function findErrandConcept(tokens: string[]): string | undefined {
  const available = new Set(tokens);
  return ERRAND_CONCEPT_RULES.find((rule) =>
    rule.requires.every((token) => available.has(token))
  )?.key;
}
