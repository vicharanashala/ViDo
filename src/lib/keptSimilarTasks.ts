const MAX_KEPT_PAIRS = 200;

/** Similar-task pairs the user chose to keep, so they are not asked about again. */
export function loadKeptSimilarTasks(storageKey: string): Set<string> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]');
    return new Set(Array.isArray(raw) ? raw.filter((key): key is string => typeof key === 'string') : []);
  } catch {
    return new Set();
  }
}

export function saveKeptSimilarTasks(storageKey: string, keys: ReadonlySet<string>): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify([...keys].slice(-MAX_KEPT_PAIRS)));
  } catch {
    // The choice still applies until the page is reloaded.
  }
}
