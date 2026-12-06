import { floatingBounds, type FloatingBounds } from '@cujuju/solidjs-hooks';
import {
  viewportSize,
  viewportScrollTick,
  acquireViewportListeners,
  ensureViewportListeners,
  refreshViewportSize,
  type ViewportListenerOptions,
} from './_internal/viewportListeners.js';

export {
  viewportSize,
  viewportScrollTick,
  acquireViewportListeners,
  ensureViewportListeners,
  type ViewportListenerOptions,
};

/**
 * `cursor`: below-right of the pointer, hysteresis flips, ignores `anchor`. `above-*`/`below-*`:
 * that side of `anchor`; `-start`/`-end` align left/right edges.
 */
export type KvTooltipPlacement =
  | 'cursor'
  | 'above-start'
  | 'below-start'
  | 'above-end'
  | 'below-end';

/**
 * Equals `DEFAULT_POPOVER_OFFSET_PX` in `@cujuju/solidjs-anchored-popover`, so a tooltip and
 * menu on one trigger share an offset grid. Change only with that constant.
 */
export const DEFAULT_ANCHOR_GAP_PX = 4;

/**
 * Used when `anchor` is set but `placement` stays `'cursor'`; matches anchored-popover's
 * default direction.
 */
export const DEFAULT_ANCHORED_PLACEMENT: KvTooltipPlacement = 'below-start';

/** Structural `DOMRect` subset so tests can pass plain literals. */
export interface AnchorRectLike {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface RectPlacementInput {
  rect: AnchorRectLike;
  /** Measured panel width / height in px. */
  w: number;
  h: number;
  /** Where the panel may sit: `floatingBounds()`, the viewport minus host-reserved edges. */
  bounds: Pick<FloatingBounds, 'top' | 'right' | 'bottom' | 'left'>;
  placement: KvTooltipPlacement;
  anchorGapPx: number;
  edgePadPx: number;
}

/**
 * Place against a rect; invariant: never overlap the anchor. Vertical overflow flips sides,
 * else stays flush on the roomier side, overflowing the viewport. Horizontal falls back to a
 * clamp. Pure.
 */
export function placeAgainstRect(input: RectPlacementInput): { x: number; y: number } {
  const { rect, w, h, bounds, placement, anchorGapPx, edgePadPx } = input;
  const minY = bounds.top + edgePadPx;
  const maxY = bounds.bottom - edgePadPx;
  const minX = bounds.left + edgePadPx;
  const maxX = bounds.right - edgePadPx;

  // ── Vertical: side of the rect, with a real flip ──────────────────────────
  const wantAbove = placement === 'above-start' || placement === 'above-end';
  const aboveY = rect.top - h - anchorGapPx;
  const belowY = rect.bottom + anchorGapPx;
  const aboveFits = aboveY >= minY;
  const belowFits = belowY + h <= maxY;

  let y: number | undefined = wantAbove
    ? aboveFits
      ? aboveY
      : belowFits
        ? belowY
        : undefined
    : belowFits
      ? belowY
      : aboveFits
        ? aboveY
        : undefined;
  if (y === undefined) {
    // Neither side fits: keep the side with more room, stay flush.
    const roomAbove = rect.top - anchorGapPx - minY;
    const roomBelow = maxY - rect.bottom - anchorGapPx;
    y = roomAbove > roomBelow ? aboveY : belowY;
  }

  // ── Horizontal: requested alignment, switching to the opposite on overflow ─
  const wantEnd = placement === 'above-end' || placement === 'below-end';
  const startX = rect.left;
  const endX = rect.right - w;
  const startFits = startX >= minX && startX + w <= maxX;
  const endFits = endX >= minX && endX + w <= maxX;

  let x: number | undefined = wantEnd
    ? endFits
      ? endX
      : startFits
        ? startX
        : undefined
    : startFits
      ? startX
      : endFits
        ? endX
        : undefined;
  if (x === undefined) {
    // Panel wider than the room either alignment leaves: plain viewport clamp.
    // Overlapping the anchor horizontally is harmless — the panel is already
    // above or below it, never beside it.
    x = Math.max(minX, Math.min(startX, maxX - w));
  }

  // An anchor inside a reserved edge (a title bar) puts the panel past it, not beside the anchor.
  return { x, y: Math.max(y, minY) };
}

export interface ClampedPositionOptions {
  /** Cursor X / Y in viewport coords. Consulted in cursor mode only. */
  getX: () => number;
  getY: () => number;
  /** Measured panel width / height in px. */
  getW: () => number;
  getH: () => number;
  hysteresisPx: number;
  edgePadPx: number;
  mouseOffsetX: number;
  mouseOffsetY: number;
  /**
   * Returning a rect selects anchored mode (`getX`/`getY` and hysteresis ignored); `null`
   * falls back to cursor mode, so an unmounted anchor degrades.
   */
  getAnchorRect?: () => AnchorRectLike | null;
  getPlacement?: () => KvTooltipPlacement;
  getAnchorGapPx?: () => number;
}

/**
 * Clamped reactive position. Cursor mode flips around the point with hysteresis; anchored mode
 * uses `placeAgainstRect` without hysteresis (a static rect can't strobe). Tracks resize and scroll.
 */
export function createClampedPosition(
  opts: ClampedPositionOptions,
): () => { x: number; y: number } {
  ensureViewportListeners();
  // Per show: a scrollbar can appear with no resize event. Residual — one that
  // toggles mid-show is not seen until the next show.
  refreshViewportSize();
  let flippedLeft = false;
  let flippedUp = false;

  return () => {
    const w = opts.getW();
    const h = opts.getH();
    const { vw, vh } = viewportSize();
    // The scrollbar-excluding viewport minus host-reserved edges (a title bar).
    const bounds = floatingBounds({ width: vw, height: vh });
    // Subscribe only — see `viewportScrollTick`. Read before the anchored early-return
    // so the subscription exists in both modes.
    void viewportScrollTick();

    const rect = opts.getAnchorRect?.() ?? null;
    if (rect) {
      const requested = opts.getPlacement?.() ?? 'cursor';
      return placeAgainstRect({
        rect,
        w,
        h,
        bounds,
        placement: requested === 'cursor' ? DEFAULT_ANCHORED_PLACEMENT : requested,
        anchorGapPx: opts.getAnchorGapPx?.() ?? DEFAULT_ANCHOR_GAP_PX,
        edgePadPx: opts.edgePadPx,
      });
    }

    const mx = opts.getX();
    const my = opts.getY();
    const { hysteresisPx, edgePadPx, mouseOffsetX, mouseOffsetY } = opts;

    // Horizontal: default right of cursor, flip left with hysteresis
    let x = mx + mouseOffsetX;
    const maxX = bounds.right - edgePadPx;
    const maxY = bounds.bottom - edgePadPx;
    const wouldOverflowRight = x + w > maxX;
    if (flippedLeft) {
      if (!wouldOverflowRight && mx + mouseOffsetX + w < maxX - hysteresisPx) {
        flippedLeft = false;
        x = mx + mouseOffsetX;
      } else {
        x = mx - w - mouseOffsetX;
      }
    } else if (wouldOverflowRight) {
      flippedLeft = true;
      x = mx - w - mouseOffsetX;
    }
    x = Math.max(x, bounds.left + edgePadPx);

    // Vertical: default below cursor, flip above with hysteresis
    let y = my + mouseOffsetY;
    const wouldOverflowBottom = y + h > maxY;
    if (flippedUp) {
      if (!wouldOverflowBottom && my + mouseOffsetY + h < maxY - hysteresisPx) {
        flippedUp = false;
        y = my + mouseOffsetY;
      } else {
        y = my - h - (mouseOffsetY / 2);
      }
    } else if (wouldOverflowBottom) {
      flippedUp = true;
      y = my - h - (mouseOffsetY / 2);
    }
    y = Math.max(y, bounds.top + edgePadPx);

    return { x, y };
  };
}
