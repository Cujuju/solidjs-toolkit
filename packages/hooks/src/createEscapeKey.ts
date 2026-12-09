import { type Accessor } from 'solid-js';
import { safeAddEventListener, getGlobalTarget } from './_internal/safeEvent.js';

export interface CreateEscapeKeyOptions {
  /** Optional accessor gating the listener. When returns false, handler is suppressed. */
  enabled?: Accessor<boolean>;
}

/**
 * Fires `handler` on Escape keydown while enabled. Skips an Escape already consumed with
 * `preventDefault`, such as one an inner editor or a drag cancel claimed.
 */
export function createEscapeKey(
  handler: (e: KeyboardEvent) => void,
  options: CreateEscapeKeyOptions = {},
): void {
  const enabled = options.enabled ?? (() => true);

  const listener = (e: Event): void => {
    const ke = e as KeyboardEvent;
    if (!enabled()) return;
    if (ke.key !== 'Escape' || ke.defaultPrevented) return;
    handler(ke);
  };

  safeAddEventListener(getGlobalTarget('document'), 'keydown', listener);
}
