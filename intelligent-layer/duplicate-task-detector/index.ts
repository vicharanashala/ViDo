export { detectDuplicates } from './detectDuplicates';
export {
  scoreMatch,
  containment,
  jaccard,
  editSimilarity,
  levenshtein,
  CONCEPT_SIMILARITY,
} from './scoring';
export { normalizeText, tokenize, tokenizeWithoutSynonyms, stemToken } from './normalize';
export {
  SYNONYM_GROUPS,
  PHRASE_ALIASES,
  canonicalizeToken,
  canonicalizePhrases,
  getDuplicateSynonymTerms,
} from './synonyms';
export { ERRAND_CONCEPT_RULES, findErrandConcept } from './concepts';
export type { SynonymGroup, PhraseAlias } from './synonyms';
export type { ErrandConceptRule } from './concepts';
export type { TaskCandidate, DuplicateMatch, MatchReason, DetectOptions } from './types';
