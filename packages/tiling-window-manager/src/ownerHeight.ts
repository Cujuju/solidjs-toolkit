/** Push mode's minimum height, read by `.twm`'s min-height in styles.css. */
export const MIN_HEIGHT_VAR = '--twm-min-height';

/** clientHeight rounds to whole pixels; a box within this of the tiles' minimum is held open by it. */
const HELD_TOLERANCE_PX = 1;
/** The workspace's minimums lifted for a measurement. */
const NO_MINIMUM = '0px';

const restore = (style: CSSStyleDeclaration, name: string, value: string) => (value ? style.setProperty(name, value) : style.removeProperty(name));

/**
 * The height `box`'s owner gives it. A box held open at the tiles' minimum `heldPx` is laid out once without it, unpainted.
 * `inline`: growHeight's inline min-height carries the minimum, else MIN_HEIGHT_VAR does.
 */
export function ownerHeightOf(box: HTMLElement, measuredPx: number, heldPx: number, inline: boolean): number {
  if (!heldPx || measuredPx > heldPx + HELD_TOLERANCE_PX) return measuredPx;
  const { style } = box;
  const minHeight = style.getPropertyValue('min-height');
  const variable = style.getPropertyValue(MIN_HEIGHT_VAR);
  if (inline) style.setProperty('min-height', NO_MINIMUM);
  style.setProperty(MIN_HEIGHT_VAR, NO_MINIMUM);
  const owner = box.clientHeight;
  restore(style, 'min-height', minHeight);
  restore(style, MIN_HEIGHT_VAR, variable);
  return owner;
}
