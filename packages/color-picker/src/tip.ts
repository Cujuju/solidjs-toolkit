/** Routes every tooltip the picker shows through one place: the consumer's `tooltip` component, else a native `title`. */

import { createComponent } from 'solid-js';
import type { JSX } from 'solid-js';
import type { ColorTooltip } from './types.js';

/** The target's `title` attribute: the tip text without a consumer tooltip, undefined with one. */
export type TipTitle = () => string | undefined;

/** What a target's tip says, and the accessible name it already has. */
export interface TipSpec {
  /** Tip text; empty for none. */
  text: () => string;
  /** The target's accessible name; empty when it has none. */
  name: () => string;
}

const NO_TITLE: TipTitle = () => undefined;

/**
 * Renders `target` with its tip: wrapped in `tooltip` when set (the target gets no `title`),
 * else with the text as a native `title`. `tooltip` is read once.
 */
export function withTip(
  tooltip: ColorTooltip | undefined,
  spec: TipSpec,
  target: (title: TipTitle) => JSX.Element,
): JSX.Element {
  if (!tooltip) return target(() => spec.text() || undefined);
  return createComponent(tooltip, {
    get text() { return spec.text(); },
    get inName() { return spec.name().includes(spec.text()); },
    get children() { return target(NO_TITLE); },
  });
}
