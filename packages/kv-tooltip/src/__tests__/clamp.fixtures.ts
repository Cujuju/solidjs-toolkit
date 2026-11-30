import { DEFAULT_ANCHOR_GAP_PX, type AnchorRectLike } from '../clamp.js';

/**
 * Contract tests for `placeAgainstRect`. Invariant: the panel never overlaps its anchor (the
 * pre-0.2.0 clamp slid it onto the anchor at the top edge).
 */

export const PANEL_W = 200;
export const PANEL_H = 100;
export const EDGE_PAD = 8;
export const GAP = DEFAULT_ANCHOR_GAP_PX;

/** A 120x24 field somewhere in the viewport. */
export function rectAt(left: number, top: number, w = 120, h = 24): AnchorRectLike {
  return { left, top, right: left + w, bottom: top + h };
}
