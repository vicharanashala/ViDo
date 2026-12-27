/**
 * Client-side state scope for preview and per-user persisted preferences.
 *
 * Live mode with no initialized auth user resolves to `null`: no persisted
 * state is read or written until a stable user identifier is available, which
 * prevents state leakage across logout and account transitions.
 */
export interface ClientStateScope {
  /** Stable localStorage prefix, e.g. `vido:preview:` or `vido:user:<uid>:`. */
  readonly storagePrefix: string;
  /** Stable suffix for in-tab change events belonging to this scope. */
  readonly eventSuffix: string;
}

const PREVIEW_SCOPE: ClientStateScope = {
  storagePrefix: 'vido:preview:',
  eventSuffix: ':preview',
};

export function resolveClientStateScope(input: {
  isPreview?: boolean;
  userId?: string | null;
}): ClientStateScope | null {
  if (input.isPreview) return PREVIEW_SCOPE;
  const userId = input.userId?.trim();
  if (!userId) return null;
  const encoded = encodeURIComponent(userId);
  return {
    storagePrefix: `vido:user:${encoded}:`,
    eventSuffix: `:user:${encoded}`,
  };
}

export function scopedStorageKey(
  scope: ClientStateScope | null,
  name: string
): string | null {
  return scope ? `${scope.storagePrefix}${name}` : null;
}

export function scopedChangeEvent(
  scope: ClientStateScope | null,
  eventName: string
): string | null {
  return scope ? `vido:${eventName}-changed${scope.eventSuffix}` : null;
}
