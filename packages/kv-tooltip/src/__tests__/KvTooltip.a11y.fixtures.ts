import { Show, type JSX } from 'solid-js';
import { getTrigger as getWrapper } from './KvTooltip.dom.fixtures.js';

/**
 * Accessibility contract: the portalled panel's `role="tooltip"` announces nothing, so a
 * hidden describedby node, focus/blur/Escape and tab-stop rules carry the tooltip.
 */

/** `createComponent` infers from Show's LAST (keyed) overload; pin the non-keyed one. */
export const UnkeyedShow = Show as (props: {
  when: boolean;
  fallback: JSX.Element;
  children: JSX.Element;
}) => JSX.Element;
/** The pointer coordinate `fireMouse` reports, in both axes. */
export const POINTER_CLIENT_XY = 10;

/** The hidden node the wrapper's aria-describedby resolves to. */
export function getDescriptionNode(container: HTMLElement): HTMLElement | null {
  const id = getWrapper(container).getAttribute('aria-describedby');
  return id ? document.getElementById(id) : null;
}

export function fireMouse(el: EventTarget, type: 'mouseenter' | 'mouseleave'): void {
  el.dispatchEvent(
    new MouseEvent(type, { bubbles: true, clientX: POINTER_CLIENT_XY, clientY: POINTER_CLIENT_XY }),
  );
}

export function fireFocus(el: EventTarget, type: 'focusin' | 'focusout'): void {
  el.dispatchEvent(new FocusEvent(type, { bubbles: true }));
}
