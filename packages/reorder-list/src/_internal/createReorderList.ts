import { valueAt } from './valueAt.js';
/**
 * createReorderList — generic drag-to-reorder primitive for SolidJS.
 *
 * Handles variable-height items, single-axis movement, and smooth CSS
 * transition reflow. Zero external dependencies beyond solid-js.
 * Works with any element type — spread `itemProps(id)` onto each
 * sortable item.
 *
 * Collision model (edge-overlap):
 *   - Dragged card follows the pointer via transform.
 *   - Swap triggers when the dragged card's leading edge overlaps a
 *     neighbor past a split threshold (40% forward, 70% reverse).
 *   - After a swap, effective positions shift by half the dragged size,
 *     creating a reduced dead zone that allows easy reversal.
 *   - Displaced cards animate via CSS transition ("pop" reflow).
 */

import { createSignal, createRoot, onCleanup, getOwner } from 'solid-js';
import {
  DEFAULT_ARMED_CLASS, DEFAULT_SKIP_SELECTOR, DEFAULT_TOUCH_HOLD_MS, DEFAULT_TOUCH_HOLD_TOLERANCE,
  blockNextClick, createCancelListeners, startPressHold, createScrollTracker, registerNode,
} from './shared.js';

export { DEFAULT_SKIP_SELECTOR };

// ── Types ──────────────────────────────────────────────────────────────────

type ReorderListCallback =
  | { onReorder: (fromIndex: number, toIndex: number) => void; onMove?: never }
  | { onReorder?: never; onMove: (id: string, anchorId: string, position: 'before' | 'after') => void };

export type ReorderListOptions = ReorderListCallback & {
  /** Reactive list of IDs in current order */
  ids: () => string[];
  /** Drag axis — 'y' (default) or 'x' */
  axis?: 'x' | 'y';
  /** Pixels of movement before drag activates (default: 5) */
  activateDistance?: number;
  /** Duration of displacement transition in ms (default: 200) */
  transitionMs?: number;
  /** CSS class applied to the active (dragged) item (default: 'reorder-active') */
  activeClass?: string;
  /** Scale factor for the dragged item's visual "lift" (default: 0.97).
   *  Set to 1.0 for no scale effect. */
  dragScale?: number;
  /** Whether to call stopPropagation on pointerdown. Set to false to allow
   *  pointer events to reach parent elements. (default: true) */
  stopPropagation?: boolean;
  /** CSS selector matched via `closest()` from the pointerdown target.
   *  When the selector matches, drag activation is skipped — useful for
   *  guarding interactive children (default behaviour) but configurable
   *  for cases where the draggable item itself has interactive
   *  semantics (e.g. a `<div role="button">` that IS the draggable).
   *  Defaults to {@link DEFAULT_SKIP_SELECTOR}. Set to an empty string
   *  to disable the skip entirely. */
  skipSelector?: string;
  /** Milliseconds a touch or pen press must be held before it can drag
   *  (default: 200). Stops a finger flick from grabbing an item. Moving more
   *  than `touchHoldTolerance` or lifting during the hold gives the press up.
   *  A mouse never waits. Set to 0 to turn the hold off. */
  touchHoldMs?: number;
  /** Pixels a press may wander during the hold (default: 10). */
  touchHoldTolerance?: number;
  /** CSS class on an item whose hold has completed, until it is dragged or
   *  let go (default: 'reorder-armed'). Use it to show the item is ready. */
  armedClass?: string;
  /** Scrollable element for edge scrolling and scroll-aware drag positions. */
  autoScroll?: () => HTMLElement | undefined;
  /** Axis position in the viewport and size at measurement time, including unmounted items. */
  measureItem?: (id: string, index: number) => { start: number; size: number } | undefined;
};

const SCROLL_EDGE_PX = 48;
const SCROLL_SPEED_PX_PER_MS = 0.9;
const MAX_SCROLL_FRAME_MS = 32;

interface CachedRect {
  start: number;  // top (y) or left (x)
  size: number;   // height or width
  end: number;    // start + size
}

interface DragState {
  id: string;
  sourceIndex: number;
  startPointer: number;
  delta: number;
  rects: CachedRect[];         // original positions, immutable during drag
  effectiveStarts: number[];   // mutable — updated after each swap for anti-jitter
  draggedSize: number;
  currentTarget: number;
  ids: string[];
}

// ── Primitive ──────────────────────────────────────────────────────────────

export function createReorderList(options: ReorderListOptions) {
  const getAxis = () => options.axis ?? 'y';
  // Pixels of pointer movement required before drag activates.
  // Prevents accidental drag on click (normal mouse jitter is 1-3px).
  const getActivateDistance = () => options.activateDistance ?? 5;
  const getTransitionMs = () => options.transitionMs ?? 200;
  const getActiveClass = () => options.activeClass ?? 'reorder-active';

  // Scale factor applied to the dragged item for visual "lift" effect.
  // 0.97 = 3% shrink. Set to 1.0 for no scale. Consumers can override.
  const DRAG_SCALE = options.dragScale ?? 0.97;
  const getStopPropagation = () => options.stopPropagation ?? true;
  const getSkipSelector = () => options.skipSelector ?? DEFAULT_SKIP_SELECTOR;
  const getTouchHoldMs = () => options.touchHoldMs ?? DEFAULT_TOUCH_HOLD_MS;
  const getTouchHoldTolerance = () => options.touchHoldTolerance ?? DEFAULT_TOUCH_HOLD_TOLERANCE;
  const getArmedClass = () => options.armedClass ?? DEFAULT_ARMED_CLASS;

  // Registered elements keyed by ID
  const nodes = new Map<string, HTMLElement>();

  // Reactive signals in an isolated root — immune to parent scope disposal.
  // Without createRoot, SolidJS can dispose these signals (and fire onCleanup)
  // when the parent component's reactive graph re-evaluates during a drag,
  // killing the active drag mid-flight.
  let disposeRoot: (() => void) | undefined;
  const { activeId, setActiveId, targetIdx, setTargetIdx, armedId, setArmedId } = createRoot((dispose) => {
    disposeRoot = dispose;
    const [activeId, setActiveId] = createSignal<string | null>(null);
    const [targetIdx, setTargetIdx] = createSignal<number>(-1);
    const [armedId, setArmedId] = createSignal<string | null>(null);
    return { activeId, setActiveId, targetIdx, setTargetIdx, armedId, setArmedId };
  });

  // Stored so cancel handlers can clean up pointer listeners from onPointerDown
  let pointerCleanup: (() => void) | null = null;

  // Non-reactive drag state — mutated in pointermove for performance
  let drag: DragState | null = null;

  // rAF handle for batching dragged item transform updates
  let dragRaf: number = 0;

  // ── Helpers ────────────────────────────────────────────────────────────

  const ptr = (e: PointerEvent) => getAxis() === 'y' ? e.clientY : e.clientX;
  const tx = (px: number) =>
    getAxis() === 'y' ? `translateY(${px}px)` : `translateX(${px}px)`;

  /** Measure one element into a CachedRect along the active axis */
  function measure(el: HTMLElement): CachedRect {
    const r = el.getBoundingClientRect();
    const start = getAxis() === 'y' ? r.top : r.left;
    const size = getAxis() === 'y' ? r.height : r.width;
    return { start, size, end: start + size };
  }

  function displaceItem(el: HTMLElement, index: number, state: DragState) {
    const { sourceIndex, currentTarget, draggedSize } = state;
    let shift = 0;
    if (index > sourceIndex && index <= currentTarget) shift = -draggedSize;
    else if (index < sourceIndex && index >= currentTarget) shift = draggedSize;
    el.style.transform = shift !== 0 ? tx(shift) : '';
  }

  function styleDragItem(el: HTMLElement, index: number, state: DragState, animate: boolean) {
    el.style.willChange = 'transform';
    if (index === state.sourceIndex) {
      el.style.transition = 'none';
      el.style.zIndex = '50';
      el.style.position = 'relative';
      el.style.pointerEvents = 'none';
      el.style.transform = state.delta === 0 ? `scale(${DRAG_SCALE})` : `${tx(state.delta)} scale(${DRAG_SCALE})`;
    } else {
      el.style.transition = animate ? `transform ${getTransitionMs()}ms ease` : 'none';
      el.style.pointerEvents = 'none';
      if (!animate) displaceItem(el, index, state);
    }
  }

  /**
   * Edge-overlap target calculation.
   *
   * For each non-source item, compute how much the dragged card's leading
   * edge overlaps it. Uses split thresholds: 40% for forward swaps (stable),
   * 70% for reversals (easy undo). effectiveStarts shift by half the dragged
   * size after swaps, creating a moderate dead zone for anti-jitter.
   *
   * Returns sourceIndex + belowCount - aboveCount, since each overlapped
   * item below pushes the target forward and each above pulls it back.
   */
  function calcTarget(
    draggedStart: number,
    draggedEnd: number,
    sourceIndex: number,
    state: DragState,
  ): number {
    const { rects, effectiveStarts, draggedSize, currentTarget } = state;
    let belowCount = 0;
    let aboveCount = 0;

    for (let i = 0; i < rects.length; i++) {
      if (i === sourceIndex) continue;

      const targetSize = valueAt(rects, i).size;
      const effectiveStart = valueAt(effectiveStarts, i);
      const effectiveEnd = effectiveStart + targetSize;

      // Split threshold: displaced items use a HIGH threshold (easy to release),
      // non-displaced items use a LOW threshold (stable forward movement).
      const isDisplaced = (i > sourceIndex && i <= currentTarget)
                       || (i < sourceIndex && i >= currentTarget);
      const pct = isDisplaced ? 0.70 : 0.40;
      const overlapThreshold = Math.min(draggedSize, targetSize) * pct;

      if (i > sourceIndex) {
        const overlap = draggedEnd - effectiveStart;
        if (overlap > overlapThreshold) belowCount++;
      } else {
        const overlap = effectiveEnd - draggedStart;
        if (overlap > overlapThreshold) aboveCount++;
      }
    }

    return sourceIndex + belowCount - aboveCount;
  }

  /**
   * After the target changes, update effectiveStarts to create the anti-jitter
   * dead zone. Uses half of draggedSize (decoupled from visual displacement)
   * so reversals are easy while forward movement stays stable.
   */
  function updateEffectivePositions(state: DragState) {
    const { rects, sourceIndex, currentTarget, draggedSize, effectiveStarts } = state;
    const halfShift = draggedSize * 0.5;

    for (let i = 0; i < rects.length; i++) {
      if (i === sourceIndex) {
        effectiveStarts[i] = valueAt(rects, i).start;
        continue;
      }

      if (currentTarget > sourceIndex && i > sourceIndex && i <= currentTarget) {
        effectiveStarts[i] = valueAt(rects, i).start - halfShift;
      } else if (currentTarget < sourceIndex && i >= currentTarget && i < sourceIndex) {
        effectiveStarts[i] = valueAt(rects, i).start + halfShift;
      } else {
        effectiveStarts[i] = valueAt(rects, i).start;
      }
    }
  }

  // ── Drag lifecycle ─────────────────────────────────────────────────────

  function activate(
    id: string,
    sourceIndex: number,
    ids: string[],
    startPointer: number,
    scrollDelta = 0,
  ) {
    // Prune stale entries — items removed from the list since last drag
    const idSet = new Set(ids);
    for (const key of nodes.keys()) {
      if (!idSet.has(key)) nodes.delete(key);
    }

    // Store rects in the scroll frame at drag start.
    const rects: CachedRect[] = ids.map((itemId, index) => {
      const el = nodes.get(itemId);
      const rect = options.measureItem?.(itemId, index) ?? (el && measure(el));
      if (!rect) return { start: 0, size: 0, end: 0 };
      const start = rect.start + scrollDelta;
      return { start, size: rect.size, end: start + rect.size };
    });

    const effectiveStarts = rects.map(r => r.start);

    const state: DragState = {
      id,
      sourceIndex,
      startPointer,
      delta: 0,
      rects,
      effectiveStarts,
      draggedSize: valueAt(rects, sourceIndex).size,
      currentTarget: sourceIndex,
      ids,
    };
    drag = state;

    setActiveId(id);
    setTargetIdx(sourceIndex);

    // Style: dragged item gets instant scale lift,
    // all others get smooth transition for displacement animation.
    ids.forEach((itemId, index) => {
      const el = nodes.get(itemId);
      if (el) styleDragItem(el, index, state, true);
    });

    document.body.style.cursor = 'grabbing';
    cancel.add();
  }

  function updateDrag(pointerPos: number) {
    if (!drag) return;
    const { sourceIndex, startPointer, rects, ids } = drag;
    const delta = pointerPos - startPointer;
    drag.delta = delta;

    // Move dragged item — batched to one DOM write per frame
    const draggedEl = nodes.get(valueAt(ids, sourceIndex));
    if (draggedEl) {
      if (dragRaf) cancelAnimationFrame(dragRaf);
      dragRaf = requestAnimationFrame(() => {
        draggedEl.style.transform = `${tx(delta)} scale(${DRAG_SCALE})`;
        dragRaf = 0;
      });
    }

    // Dragged card's current edges
    const draggedStart = valueAt(rects, sourceIndex).start + delta;
    const draggedEnd = draggedStart + valueAt(rects, sourceIndex).size;

    const prevTarget = drag.currentTarget;
    const targetIndex = calcTarget(draggedStart, draggedEnd, sourceIndex, drag);
    drag.currentTarget = targetIndex;

    // Only update displacement transforms when the target actually changes
    if (targetIndex !== prevTarget) {
      updateEffectivePositions(drag);
      setTargetIdx(targetIndex);

      const transition = `transform ${getTransitionMs()}ms ease`;
      for (let i = 0; i < ids.length; i++) {
        if (i === sourceIndex) continue;
        const el = nodes.get(valueAt(ids, i));
        if (!el) continue;

        el.style.transition = transition;
        displaceItem(el, i, drag);
      }
    }
  }

  /** Commit the drag — clear styles, block post-drag click, fire onReorder. */
  function commitDrag() {
    if (!drag) return;
    if (pointerCleanup) { pointerCleanup(); pointerCleanup = null; }
    const { sourceIndex, currentTarget, ids } = drag;

    cancel.remove();
    setActiveId(null);
    setTargetIdx(-1);
    clearDragStyles();
    blockNextClick();

    const from = sourceIndex;
    const to = currentTarget;
    drag = null;
    if (from === to) return;
    if (options.onReorder) {
      options.onReorder(from, to);
      return;
    }

    const currentIds = options.ids();
    const id = valueAt(ids, from);
    const anchorId = valueAt(ids, to);
    if (currentIds.includes(id) && currentIds.includes(anchorId)) {
      options.onMove(id, anchorId, from < to ? 'after' : 'before');
    }
  }

  /** Cancel the drag — clear styles, don't commit reorder. */
  function cancelDrag() {
    if (!drag) return;
    if (pointerCleanup) { pointerCleanup(); pointerCleanup = null; }
    cancel.remove();
    setActiveId(null);
    setTargetIdx(-1);
    clearDragStyles();
    drag = null;
  }

  // ── Cancellation handlers ──────────────────────────────────────────────

  const cancel = createCancelListeners({ onCancel: cancelDrag });

  function clearDragStyles() {
    if (dragRaf) { cancelAnimationFrame(dragRaf); dragRaf = 0; }

    const targets = drag?.ids
      ? drag.ids.map(id => nodes.get(id)).filter((el): el is HTMLElement => !!el)
      : [...nodes.values()];
    for (const el of targets) {
      el.style.transform = '';
      el.style.transition = '';
      el.style.zIndex = '';
      el.style.position = '';
      el.style.willChange = '';
      el.style.pointerEvents = '';
    }
    document.body.style.cursor = '';
  }

  // ── Pointer event wiring ───────────────────────────────────────────────

  function onPointerDown(id: string, e: PointerEvent) {
    if (e.button !== 0) return;
    if (drag) return;

    // Don't start drag on interactive children (buttons, inputs, links).
    // Without this, clicking a button and moving 5px activates a drag
    // instead of the button's click handler — especially problematic for
    // delete buttons and trailing-column controls. Selector is
    // configurable via `skipSelector`; pass an empty string to disable.
    const skip = getSkipSelector();
    if (skip && (e.target as HTMLElement).closest(skip)) return;

    if (getStopPropagation()) e.stopPropagation();

    const ids = options.ids();
    const sourceIndex = ids.indexOf(id);
    if (sourceIndex === -1) return;

    // A new press replaces one still waiting (e.g. a second finger during a hold).
    if (pointerCleanup) { pointerCleanup(); pointerCleanup = null; }

    const start = ptr(e);
    const threshold = getActivateDistance();
    let activated = false;
    const hold = startPressHold(e, {
      ms: getTouchHoldMs(),
      tolerance: getTouchHoldTolerance(),
      onHeld: () => setArmedId(id),
    });

    const release = () => { if (pointerCleanup) { pointerCleanup(); pointerCleanup = null; } };
    let scrollFrame = 0;
    let scrollContainer: HTMLElement | undefined;
    let scrollTracker: ReturnType<typeof createScrollTracker> | undefined;
    let lastPosition = start;
    let scrollLimit = 0;
    let previousFrame = 0;
    let pointer = e;

    const vertical = getAxis() === 'y';
    const readScroll = (el: HTMLElement) => vertical ? el.scrollTop : el.scrollLeft;
    const readScrollLimit = (el: HTMLElement) =>
      vertical ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth;

    function refreshLayout(scrollDelta: number): boolean {
      const previous = drag;
      if (!previous || !options.onMove) return false;
      const currentIds = options.ids();
      if (currentIds === previous.ids) return false;
      if (currentIds.length === previous.ids.length &&
          currentIds.every((itemId, index) => itemId === valueAt(previous.ids, index))) return false;

      const index = currentIds.indexOf(id);
      if (index === -1) {
        cancelDrag();
        return false;
      }

      clearDragStyles();
      if (scrollContainer) scrollLimit = readScrollLimit(scrollContainer);
      activate(id, index, currentIds, previous.startPointer, scrollDelta);
      if (drag) {
        // Keep the dragged row at the same offset from the pointer.
        drag.startPointer += valueAt(drag.rects, index).start - valueAt(previous.rects, previous.sourceIndex).start;
      }
      return true;
    }

    function retarget() {
      if (!drag) return;
      const scrollDelta = scrollTracker?.read()[vertical ? 'y' : 'x'] ?? 0;
      const layoutChanged = refreshLayout(scrollDelta);
      const position = ptr(pointer) + scrollDelta;
      if (layoutChanged || position !== lastPosition) {
        lastPosition = position;
        updateDrag(position);
      }
    }

    function scrollAtEdge(now: number) {
      if (!drag || !scrollContainer) return;
      const rect = scrollContainer.getBoundingClientRect();
      const edge = Math.min(SCROLL_EDGE_PX, (vertical ? rect.height : rect.width) / 2);
      const cross = vertical ? pointer.clientX : pointer.clientY;
      const crossStart = vertical ? rect.left : rect.top;
      const crossEnd = vertical ? rect.right : rect.bottom;
      const position = ptr(pointer);
      const nearStart = position - (vertical ? rect.top : rect.left);
      const nearEnd = (vertical ? rect.bottom : rect.right) - position;
      const elapsed = Math.min(now - previousFrame, MAX_SCROLL_FRAME_MS);
      previousFrame = now;

      const offset = readScroll(scrollContainer);
      if (edge > 0 && cross >= crossStart && cross <= crossEnd) {
        const direction = nearStart < nearEnd ? -1 : 1;
        const depth = Math.max(0, Math.min(1, 1 - Math.min(nearStart, nearEnd) / edge));
        const step = direction * Math.round(depth * SCROLL_SPEED_PX_PER_MS * elapsed);
        if (step !== 0) {
          const next = Math.max(0, Math.min(scrollLimit, offset + step));
          if (vertical) scrollContainer.scrollTop = next;
          else scrollContainer.scrollLeft = next;
        }
      }

      retarget();
      if (drag) scrollFrame = requestAnimationFrame(scrollAtEdge);
    }

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      pointer = ev;
      if (!activated) {
        if (!hold.held) {
          if (!hold.move(ev)) release();
          return;
        }
        const distance = Math.abs(ptr(ev) - start);
        if (distance >= threshold) {
          const currentIds = options.onMove ? options.ids() : ids;
          const currentIndex = currentIds === ids ? sourceIndex : currentIds.indexOf(id);
          if (currentIndex === -1) return release();
          activated = true;
          setArmedId(null);
          scrollContainer = options.autoScroll?.();
          const source = nodes.get(id);
          if (source) scrollTracker = createScrollTracker(source, retarget, scrollContainer);
          if (scrollContainer) {
            scrollLimit = readScrollLimit(scrollContainer);
            previousFrame = performance.now();
            scrollFrame = requestAnimationFrame(scrollAtEdge);
          }
          lastPosition = ptr(ev);
          activate(id, currentIndex, currentIds, lastPosition);
        }
        return;
      }
      retarget();
    };

    const onUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== e.pointerId || upEvent.button !== 0) return;
      if (activated) {
        pointer = upEvent;
        retarget();
      }
      if (pointerCleanup) { pointerCleanup(); pointerCleanup = null; }
      if (activated) commitDrag();
    };

    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      if (activated) cancelDrag();
      else {
        pointerCleanup?.();
        pointerCleanup = null;
      }
    };

    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onCancel);
    pointerCleanup = () => {
      hold.stop();
      setArmedId(null);
      scrollTracker?.dispose();
      cancelAnimationFrame(scrollFrame);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onCancel);
    };
  }

  // ── Cleanup ────────────────────────────────────────────────────────────

  // Guard: only register onCleanup if running inside a SolidJS reactive owner.
  // This makes the primitive safe to use in tests or imperative code outside
  // a component tree. When used inside a component, cleanup fires automatically
  // on unmount.
  if (getOwner()) {
    onCleanup(() => {
      if (drag) cancelDrag();
      pointerCleanup?.();
      nodes.clear();
      disposeRoot?.();
    });
  }

  // ── Public API ─────────────────────────────────────────────────────────

  return {
    /** Spread onto each reorderable item element */
    itemProps: (id: string) => ({
      ref: (el: HTMLElement | undefined) => {
        if (!registerNode(nodes, id, el)) return;
        if (drag) {
          const index = drag.ids.indexOf(id);
          if (index !== -1) styleDragItem(el, index, drag, false);
        }
      },
      onPointerDown: (e: PointerEvent) => onPointerDown(id, e),
      classList: { [getActiveClass()]: activeId() === id, [getArmedClass()]: armedId() === id },
      'data-reorder-id': id,
    }),

    /** Whether the given item is currently being dragged */
    isActive: (id: string) => activeId() === id,

    /** Whether any item is currently being dragged */
    isDragging: () => activeId() !== null,

    /** The ID of the item currently being dragged, or null */
    activeId,

    /** The current drop target index, or -1 if not dragging */
    targetIndex: targetIdx,

    /** The ID of the item whose touch hold has completed, or null */
    armedId,

    /** Manually dispose the isolated reactive root. Call this if you created
     *  the primitive outside a SolidJS owner scope and need deterministic cleanup. */
    dispose: () => {
      if (drag) cancelDrag();
      pointerCleanup?.();
      nodes.clear();
      disposeRoot?.();
    },
  };
}
